using System.Globalization;
using System.Text.Json;
using ClinicDesk.Api.Data;

namespace ClinicDesk.Api.Endpoints.V1;

/// <summary>
/// /api/appointments, v1 contract. M2: a faithful port of the legacy AppointmentsController, including the
/// inline double-booking rule with its &lt;= boundary bug and the server-local clock. Hardened in M3.
/// </summary>
public static class AppointmentsV1
{
    public sealed record AppointmentDto(int Id, int ClientId, string ClientName, string Doctor, DateTime Start, DateTime End,
        string? Reason, string Status, DateTime CreatedAt);

    public sealed class BookingBody
    {
        public int ClientId { get; set; }
        public string? Doctor { get; set; }
        public DateTime Start { get; set; }
        public int DurationMinutes { get; set; }
        public string? Reason { get; set; }
    }

    public static IEndpointRouteBuilder MapAppointmentsV1(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/appointments");

        g.MapGet("", (string? date, ClinicData db) =>
        {
            var day = string.IsNullOrEmpty(date) ? DateTime.Now.Date : DateTime.Parse(date, CultureInfo.InvariantCulture).Date;
            lock (db.Sync)
            {
                var list = db.Appointments.Where(a => a.Start >= day && a.Start < day.AddDays(1))
                    .OrderBy(a => a.Start).ThenBy(a => a.Id).Select(a => ToDto(a, db)).ToList();
                return Results.Json(list, V1Json.Options);
            }
        });

        g.MapPost("", async (HttpRequest req, ClinicData db) =>
        {
            var b = req.ContentLength == 0 ? null
                : await JsonSerializer.DeserializeAsync<BookingBody>(req.Body, V1Json.Options, req.HttpContext.RequestAborted);
            b ??= new BookingBody();
            if (b.DurationMinutes <= 0) return V1Json.Message(400, "Duration must be positive.");
            if (b.Start < DateTime.Now) return V1Json.Message(400, "Cannot book in the past.");

            var end = b.Start.AddMinutes(b.DurationMinutes);
            lock (db.Sync)
            {
                var sameDay = db.Appointments.Where(a => string.Equals(a.Doctor, b.Doctor ?? "", StringComparison.OrdinalIgnoreCase)
                    && a.Status == "Booked" && a.Start >= b.Start.Date && a.Start < b.Start.Date.AddDays(1));
                foreach (var a in sameDay)
                {
                    if (b.Start <= a.End && end >= a.Start)
                        return V1Json.Message(409, "This time slot is already booked.");
                }

                if (db.Clients.All(c => c.Id != b.ClientId))
                    throw new InvalidOperationException("FOREIGN KEY constraint on ClientId");   // legacy: SqlException -> 500

                var row = new AppointmentRow
                {
                    Id = db.NextAppointmentId(), ClientId = b.ClientId, Doctor = b.Doctor ?? "", Start = b.Start, End = end,
                    Reason = b.Reason ?? "", Status = "Booked", CreatedAt = DateTime.Now
                };
                db.Appointments.Add(row);
                return Results.Json(ToDto(row, db), V1Json.Options, statusCode: StatusCodes.Status201Created);
            }
        });

        g.MapPost("{id:int}/cancel", (int id, ClinicData db) =>
        {
            lock (db.Sync)
            {
                var row = db.Appointments.FirstOrDefault(a => a.Id == id);
                if (row is null) return Results.NotFound();
                row.Status = "Cancelled";
                return Results.Json(ToDto(row, db), V1Json.Options);
            }
        });

        return app;
    }

    private static AppointmentDto ToDto(AppointmentRow a, ClinicData db) =>
        new(a.Id, a.ClientId, db.Clients.First(c => c.Id == a.ClientId).FullName, a.Doctor, a.Start, a.End, a.Reason, a.Status, a.CreatedAt);
}

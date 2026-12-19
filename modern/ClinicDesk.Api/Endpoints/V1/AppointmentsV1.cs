using System.Globalization;
using System.Text.Json;
using ClinicDesk.Api.Application;
using ClinicDesk.Api.Domain;

namespace ClinicDesk.Api.Endpoints.V1;

/// <summary>/api/appointments, v1 contract. Dates are clinic wall-clock times without offset, as before.</summary>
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

        g.MapGet("", async (string? date, ClinicService svc, CancellationToken ct) =>
        {
            var day = svc.Clock.Today;
            if (!string.IsNullOrEmpty(date))
            {
                if (!DateTime.TryParse(date, CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed))
                    return Results.ValidationProblem(new Dictionary<string, string[]> { ["date"] = ["Use the format yyyy-MM-dd."] });
                day = DateOnly.FromDateTime(parsed);
            }
            return Results.Json((await svc.DayAsync(day, ct)).Select(v => ToDto(v, svc.Clock)), V1Json.Options);
        });

        g.MapPost("", async (HttpRequest req, ClinicService svc, CancellationToken ct) =>
        {
            var b = (req.ContentLength == 0 ? null : await JsonSerializer.DeserializeAsync<BookingBody>(req.Body, V1Json.Options, ct)) ?? new BookingBody();
            var request = new BookingRequest(b.ClientId, b.Doctor, svc.Clock.FromClinicTime(b.Start), b.DurationMinutes, b.Reason);
            var outcome = await svc.BookAsync(request, ValidationLevel.Legacy, ct);
            return outcome.Ok ? Results.Json(ToDto(outcome.Value!, svc.Clock), V1Json.Options, statusCode: StatusCodes.Status201Created) : V1Errors.From(outcome);
        });

        g.MapPost("{id:int}/cancel", async (int id, ClinicService svc, CancellationToken ct) =>
            await svc.CancelAsync(id, ct) is { } v ? Results.Json(ToDto(v, svc.Clock), V1Json.Options) : Results.NotFound());

        return app;
    }

    private static AppointmentDto ToDto(AppointmentView v, ClinicClock clock)
    {
        var a = v.Appointment;
        return new(a.Id, a.ClientId, v.ClientName, a.Doctor, clock.ToClinicTime(a.Start).DateTime, clock.ToClinicTime(a.End).DateTime,
            a.Reason, a.Status.ToString(), clock.ToClinicTime(a.CreatedAt).DateTime);
    }
}

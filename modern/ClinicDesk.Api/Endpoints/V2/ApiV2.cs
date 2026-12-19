using System.Globalization;
using ClinicDesk.Api.Application;
using ClinicDesk.Api.Domain;

namespace ClinicDesk.Api.Endpoints.V2;

/// <summary>/api/v2: the API the new Angular front end uses.</summary>
public static class ApiV2
{
    public static IEndpointRouteBuilder MapApiV2(this IEndpointRouteBuilder app, IReadOnlyList<string> doctors)
    {
        var api = app.MapGroup("/api/v2");

        api.MapGet("/clinic", (ClinicService svc) =>
            Results.Ok(new ClinicInfoV2(svc.Clock.Zone.Id, svc.Clock.Today, svc.Clock.Now, doctors)));

        api.MapGet("/doctors", () => Results.Ok(doctors));

        // Clients
        api.MapGet("/clients", async (string? search, ClinicService svc, CancellationToken ct) =>
            Results.Ok((await svc.SearchClientsAsync(search?.Trim(), ct)).Select(c => ClientV2.From(c, svc.Clock))));

        api.MapGet("/clients/{id:int}", async (int id, ClinicService svc, CancellationToken ct) =>
            await svc.GetClientAsync(id, ct) is { } c ? Results.Ok(ClientV2.From(c, svc.Clock)) : V2Errors.From(Outcome.Fail<Client>(Failure.NotFound)));

        api.MapPost("/clients", async (ClientInputV2 input, ClinicService svc, CancellationToken ct) =>
        {
            var o = await svc.CreateClientAsync(input.ToDraft(), ValidationLevel.Strict, ct);
            return o.Ok ? Results.Created($"/api/v2/clients/{o.Value!.Id}", ClientV2.From(o.Value, svc.Clock)) : V2Errors.From(o);
        });

        api.MapPut("/clients/{id:int}", async (int id, ClientInputV2 input, ClinicService svc, CancellationToken ct) =>
        {
            var o = await svc.UpdateClientAsync(id, input.ToDraft(), ValidationLevel.Strict, ct);
            return o.Ok ? Results.Ok(ClientV2.From(o.Value!, svc.Clock)) : V2Errors.From(o);
        });

        // Appointments
        api.MapGet("/appointments", async (DateOnly? date, ClinicService svc, CancellationToken ct) =>
            Results.Ok((await svc.DayAsync(date ?? svc.Clock.Today, ct)).Select(v => AppointmentV2.From(v, svc.Clock))));

        api.MapPost("/appointments", async (BookingInputV2 input, ClinicService svc, CancellationToken ct) =>
        {
            if (!TryParseStart(input.Start, svc.Clock, out var start)) return V2Errors.Field("start", "Use a date and time like 2031-03-10T10:00.");
            if (!string.IsNullOrWhiteSpace(input.Doctor) && !doctors.Contains(input.Doctor.Trim(), StringComparer.OrdinalIgnoreCase))
                return V2Errors.Field("doctor", "Unknown doctor.");
            var o = await svc.BookAsync(new BookingRequest(input.ClientId, input.Doctor, start, input.DurationMinutes, input.Reason), ValidationLevel.Strict, ct);
            return o.Ok ? Results.Created($"/api/v2/appointments/{o.Value!.Appointment.Id}", AppointmentV2.From(o.Value, svc.Clock)) : V2Errors.From(o);
        });

        api.MapPost("/appointments/{id:int}/cancel", async (int id, ClinicService svc, CancellationToken ct) =>
            await svc.CancelAsync(id, ct) is { } v ? Results.Ok(AppointmentV2.From(v, svc.Clock)) : V2Errors.From(Outcome.Fail<AppointmentView>(Failure.NotFound)));

        return app;
    }

    private static bool TryParseStart(string? text, ClinicClock clock, out DateTimeOffset start)
    {
        start = default;
        if (string.IsNullOrWhiteSpace(text)) return false;
        var hasOffset = text.EndsWith('Z') || System.Text.RegularExpressions.Regex.IsMatch(text, @"[+-]\d{2}:\d{2}$");
        if (hasOffset) return DateTimeOffset.TryParse(text, CultureInfo.InvariantCulture, DateTimeStyles.None, out start);
        if (!DateTime.TryParse(text, CultureInfo.InvariantCulture, DateTimeStyles.None, out var local)) return false;
        start = clock.FromClinicTime(local);
        return true;
    }
}

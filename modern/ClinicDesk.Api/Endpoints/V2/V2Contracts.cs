using ClinicDesk.Api.Application;
using ClinicDesk.Api.Domain;

namespace ClinicDesk.Api.Endpoints.V2;

// /api/v2 wire format: camelCase, ISO 8601 instants with the clinic's offset, dates as yyyy-MM-dd,
// statuses as lower-case strings, errors as RFC 9457 ProblemDetails.
public sealed record ClientV2(int Id, string FullName, string Phone, string? Email, DateOnly? DateOfBirth, DateTimeOffset CreatedAt)
{
    public static ClientV2 From(Client c, ClinicClock clock) => new(c.Id, c.FullName, c.Phone, c.Email, c.DateOfBirth, clock.ToClinicTime(c.CreatedAt));
}

public sealed record ClientInputV2(string? FullName, string? Phone, string? Email, DateOnly? DateOfBirth)
{
    public ClientDraft ToDraft() => new(FullName, Phone, Email, DateOfBirth);
}

public sealed record AppointmentV2(int Id, int ClientId, string ClientName, string Doctor, DateTimeOffset Start, DateTimeOffset End,
    string Reason, string Status, DateTimeOffset CreatedAt)
{
    public static AppointmentV2 From(AppointmentView v, ClinicClock clock)
    {
        var a = v.Appointment;
        return new(a.Id, a.ClientId, v.ClientName, a.Doctor, clock.ToClinicTime(a.Start), clock.ToClinicTime(a.End), a.Reason,
            a.Status == AppointmentStatus.Booked ? "booked" : "cancelled", clock.ToClinicTime(a.CreatedAt));
    }
}

/// <summary>Start: clinic wall-clock time ("2031-03-10T10:00") or an instant with an offset ("2031-03-10T09:00:00Z").</summary>
public sealed record BookingInputV2(int ClientId, string? Doctor, string? Start, int DurationMinutes, string? Reason);

public sealed record ClinicInfoV2(string TimeZone, DateOnly Today, DateTimeOffset Now, IReadOnlyList<string> Doctors);

public static class V2Errors
{
    public static IResult From<T>(Outcome<T> outcome) => outcome.Error switch
    {
        Failure.NotFound => Results.Problem(statusCode: StatusCodes.Status404NotFound, title: "Not found"),
        Failure.Invalid => Results.ValidationProblem(CamelCase(outcome.Errors!)),
        Failure.DurationNotPositive => Field("durationMinutes", "Duration must be positive."),
        Failure.InPast => Field("start", "This time is already in the past at the clinic."),
        Failure.UnknownClient => Field("clientId", "The client does not exist."),
        Failure.Clash => Results.Problem(statusCode: StatusCodes.Status409Conflict, title: "Time slot already booked", detail: outcome.Detail),
        _ => throw new InvalidOperationException($"unmapped failure {outcome.Error}")
    };

    public static IResult Field(string field, string message) =>
        Results.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });

    private static Dictionary<string, string[]> CamelCase(IDictionary<string, string[]> errors) =>
        errors.ToDictionary(e => System.Text.Json.JsonNamingPolicy.CamelCase.ConvertName(e.Key), e => e.Value);
}

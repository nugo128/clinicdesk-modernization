using System.Globalization;
using ClinicDesk.Api.Domain;
using ClinicDesk.Api.Reminders;
using ClinicDesk.Api.Storage;

namespace ClinicDesk.Api.Application;

/// <summary>
/// Use cases shared by API v1 and v2. Business rules live here and in Domain/, not in the endpoints.
/// </summary>
public sealed class ClinicService(IClinicStore store, ClinicClock clock, ReminderOutbox reminders)
{
    public ClinicClock Clock => clock;

    public Task<IReadOnlyList<Client>> SearchClientsAsync(string? search, CancellationToken ct) => store.ListClientsAsync(search, ct);

    public Task<Client?> GetClientAsync(int id, CancellationToken ct) => store.GetClientAsync(id, ct);

    public async Task<Outcome<Client>> CreateClientAsync(ClientDraft draft, ValidationLevel level, CancellationToken ct)
    {
        var errors = ClientValidation.Validate(draft, level, clock.Today);
        if (errors.Count > 0) return Outcome.Invalid<Client>(errors);
        return Outcome.Success<Client>(await store.AddClientAsync(draft, clock.Now, ct).ConfigureAwait(false));
    }

    public async Task<Outcome<Client>> UpdateClientAsync(int id, ClientDraft draft, ValidationLevel level, CancellationToken ct)
    {
        if (await store.GetClientAsync(id, ct).ConfigureAwait(false) is null) return Outcome.Fail<Client>(Failure.NotFound);
        var errors = ClientValidation.Validate(draft, level, clock.Today);
        if (errors.Count > 0) return Outcome.Invalid<Client>(errors);
        var updated = await store.UpdateClientAsync(id, draft, ct).ConfigureAwait(false);
        return updated is null ? Outcome.Fail<Client>(Failure.NotFound) : Outcome.Success<Client>(updated);
    }

    public Task<IReadOnlyList<AppointmentView>> DayAsync(DateOnly day, CancellationToken ct)
    {
        var (from, to) = clock.DayRange(day);
        return store.ListAppointmentsAsync(from, to, ct);
    }

    public async Task<Outcome<AppointmentView>> BookAsync(BookingRequest r, ValidationLevel level, CancellationToken ct)
    {
        var errors = BookingValidation.Validate(r, level);
        if (errors.Count > 0) return Outcome.Invalid<AppointmentView>(errors);
        if (r.DurationMinutes <= 0) return Outcome.Fail<AppointmentView>(Failure.DurationNotPositive);
        if (r.Start < clock.Now) return Outcome.Fail<AppointmentView>(Failure.InPast);

        var candidate = new Appointment(0, r.ClientId, r.Doctor?.Trim() ?? "", r.Start, r.Start.AddMinutes(r.DurationMinutes),
            r.Reason?.Trim() ?? "", AppointmentStatus.Booked, clock.Now);
        var result = await store.BookAsync(candidate, ct).ConfigureAwait(false);
        if (result.UnknownClient) return Outcome.Fail<AppointmentView>(Failure.UnknownClient);
        if (result.Clash is { } clash)
        {
            return Outcome.Fail<AppointmentView>(Failure.Clash, string.Create(CultureInfo.InvariantCulture,
                $"{clash.Doctor} already has an appointment from {clock.ToClinicTime(clash.Start):HH:mm} to {clock.ToClinicTime(clash.End):HH:mm}."));
        }

        var booked = result.Booked!.Appointment;
        var client = await store.GetClientAsync(booked.ClientId, ct).ConfigureAwait(false);
        if (!string.IsNullOrEmpty(client?.Phone)) reminders.TryEnqueue(new Reminder(booked.Id, client.Phone, booked.Doctor, booked.Start));
        return Outcome.Success(result.Booked!);
    }

    public Task<AppointmentView?> CancelAsync(int id, CancellationToken ct) => store.CancelAsync(id, ct);
}

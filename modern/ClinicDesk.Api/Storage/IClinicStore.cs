using ClinicDesk.Api.Domain;

namespace ClinicDesk.Api.Storage;

/// <summary>
/// Storage boundary. Values are passed as values, never spliced into query text.
/// Today: <see cref="InMemoryClinicStore"/> (optionally saved to a JSON file). An EF Core + SQLite store can be added
/// behind the same interface once NuGet is available (milestone M7).
/// </summary>
public interface IClinicStore
{
    Task<IReadOnlyList<Client>> ListClientsAsync(string? search, CancellationToken ct);
    Task<Client?> GetClientAsync(int id, CancellationToken ct);
    Task<Client> AddClientAsync(ClientDraft draft, DateTimeOffset createdAt, CancellationToken ct);
    Task<Client?> UpdateClientAsync(int id, ClientDraft draft, CancellationToken ct);

    Task<IReadOnlyList<AppointmentView>> ListAppointmentsAsync(DateTimeOffset fromInclusive, DateTimeOffset toExclusive, CancellationToken ct);

    /// <summary>
    /// Checks <see cref="BookingRules"/> and inserts in one atomic step, so two desks cannot book the same slot at once.
    /// </summary>
    Task<BookResult> BookAsync(Appointment candidate, CancellationToken ct);

    Task<AppointmentView?> CancelAsync(int id, CancellationToken ct);

    Task<int> CountClientsAsync(CancellationToken ct);
}

public sealed record BookResult(AppointmentView? Booked, Appointment? Clash, bool UnknownClient);

using System.Text.Json;
using ClinicDesk.Api.Domain;

namespace ClinicDesk.Api.Storage;

/// <summary>
/// Thread-safe in-memory store. If <c>Storage:DataFile</c> is set, every change is written to that JSON file
/// (temp file + atomic rename) and loaded again on start.
/// </summary>
public sealed class InMemoryClinicStore : IClinicStore, IDisposable
{
    private static readonly JsonSerializerOptions FileJson = new(JsonSerializerDefaults.Web) { WriteIndented = true };
    private readonly SemaphoreSlim _gate = new(1, 1);
    private readonly string? _file;
    private Snapshot _data;

    public InMemoryClinicStore(ClinicClock clock, string? dataFile)
    {
        _file = string.IsNullOrWhiteSpace(dataFile) ? null : Path.GetFullPath(dataFile);
        if (_file is not null && File.Exists(_file))
        {
            _data = JsonSerializer.Deserialize<Snapshot>(File.ReadAllText(_file), FileJson) ?? throw new InvalidDataException(_file);
        }
        else
        {
            var (clients, appointments) = SeedData.Create(clock);
            _data = new Snapshot(clients, appointments);
            Save();
        }
    }

    public async Task<IReadOnlyList<Client>> ListClientsAsync(string? search, CancellationToken ct) =>
        await Read(d =>
        {
            IEnumerable<Client> rows = d.Clients;
            if (!string.IsNullOrEmpty(search))
            {
                rows = rows.Where(c => c.FullName.Contains(search, StringComparison.OrdinalIgnoreCase)
                                    || c.Phone.Contains(search, StringComparison.OrdinalIgnoreCase));
            }
            return (IReadOnlyList<Client>)rows.OrderBy(c => c.FullName, StringComparer.OrdinalIgnoreCase).ThenBy(c => c.Id).ToList();
        }, ct);

    public Task<Client?> GetClientAsync(int id, CancellationToken ct) => Read(d => d.Clients.FirstOrDefault(c => c.Id == id), ct);

    public Task<int> CountClientsAsync(CancellationToken ct) => Read(d => d.Clients.Count, ct);

    public Task<Client> AddClientAsync(ClientDraft draft, DateTimeOffset createdAt, CancellationToken ct) => Write(d =>
    {
        var client = new Client(d.Clients.Count == 0 ? 1 : d.Clients.Max(c => c.Id) + 1, draft.FullName!.Trim(),
            draft.Phone?.Trim() ?? "", Blank(draft.Email), draft.DateOfBirth, createdAt);
        d.Clients.Add(client);
        return client;
    }, ct);

    public Task<Client?> UpdateClientAsync(int id, ClientDraft draft, CancellationToken ct) => Write(d =>
    {
        var i = d.Clients.FindIndex(c => c.Id == id);
        if (i < 0) return null;
        var updated = d.Clients[i] with { FullName = draft.FullName!.Trim(), Phone = draft.Phone?.Trim() ?? "", Email = Blank(draft.Email), DateOfBirth = draft.DateOfBirth };
        d.Clients[i] = updated;
        return updated;
    }, ct);

    public Task<IReadOnlyList<AppointmentView>> ListAppointmentsAsync(DateTimeOffset fromInclusive, DateTimeOffset toExclusive, CancellationToken ct) =>
        Read(d => (IReadOnlyList<AppointmentView>)d.Appointments.Where(a => a.Start >= fromInclusive && a.Start < toExclusive)
            .OrderBy(a => a.Start).ThenBy(a => a.Id).Select(a => View(d, a)).ToList(), ct);

    public Task<BookResult> BookAsync(Appointment candidate, CancellationToken ct) => Write(d =>
    {
        if (d.Clients.All(c => c.Id != candidate.ClientId)) return new BookResult(null, null, UnknownClient: true);
        var clash = BookingRules.FindClash(d.Appointments, candidate.Doctor, candidate.Start, candidate.End);
        if (clash is not null) return new BookResult(null, clash, false);
        var saved = candidate with { Id = d.Appointments.Count == 0 ? 1 : d.Appointments.Max(a => a.Id) + 1 };
        d.Appointments.Add(saved);
        return new BookResult(View(d, saved), null, false);
    }, ct);

    public Task<AppointmentView?> CancelAsync(int id, CancellationToken ct) => Write(d =>
    {
        var i = d.Appointments.FindIndex(a => a.Id == id);
        if (i < 0) return null;
        d.Appointments[i] = d.Appointments[i] with { Status = AppointmentStatus.Cancelled };
        return View(d, d.Appointments[i]);
    }, ct);

    public void Dispose() => _gate.Dispose();

    private static string? Blank(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();

    private static AppointmentView View(Snapshot d, Appointment a) =>
        new(a, d.Clients.FirstOrDefault(c => c.Id == a.ClientId)?.FullName ?? "");

    private async Task<T> Read<T>(Func<Snapshot, T> read, CancellationToken ct)
    {
        await _gate.WaitAsync(ct).ConfigureAwait(false);
        try { return read(_data); }
        finally { _gate.Release(); }
    }

    private async Task<T> Write<T>(Func<Snapshot, T> change, CancellationToken ct)
    {
        await _gate.WaitAsync(ct).ConfigureAwait(false);
        try
        {
            var result = change(_data);
            await SaveAsync(ct).ConfigureAwait(false);
            return result;
        }
        finally { _gate.Release(); }
    }

    private async Task SaveAsync(CancellationToken ct)
    {
        if (_file is null) return;
        Directory.CreateDirectory(Path.GetDirectoryName(_file)!);
        var tmp = _file + ".tmp";
        await File.WriteAllTextAsync(tmp, JsonSerializer.Serialize(_data, FileJson), ct).ConfigureAwait(false);
        File.Move(tmp, _file, overwrite: true);
    }

    private void Save()
    {
        if (_file is null) return;
        Directory.CreateDirectory(Path.GetDirectoryName(_file)!);
        var tmp = _file + ".tmp";
        File.WriteAllText(tmp, JsonSerializer.Serialize(_data, FileJson));
        File.Move(tmp, _file, overwrite: true);
    }

    private sealed record Snapshot(List<Client> Clients, List<Appointment> Appointments);
}

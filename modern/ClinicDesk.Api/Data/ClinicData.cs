namespace ClinicDesk.Api.Data;

// M2 strangler step: a straight port of the legacy tables to memory, so the HTTP contract can move first.
// Replaced by Storage/IClinicStore in M3.
public sealed class ClientRow
{
    public int Id { get; set; }
    public string FullName { get; set; } = "";
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public DateTime? DateOfBirth { get; set; }
    public DateTime CreatedAt { get; set; }
}

public sealed class AppointmentRow
{
    public int Id { get; set; }
    public int ClientId { get; set; }
    public string Doctor { get; set; } = "";
    public DateTime Start { get; set; }
    public DateTime End { get; set; }
    public string? Reason { get; set; }
    public string Status { get; set; } = "Booked";
    public DateTime CreatedAt { get; set; }
}

public sealed class ClinicData
{
    public object Sync { get; } = new();
    public List<ClientRow> Clients { get; } = [];
    public List<AppointmentRow> Appointments { get; } = [];
    private int _clientId;
    private int _appointmentId;

    public int NextClientId() => ++_clientId;
    public int NextAppointmentId() => ++_appointmentId;

    public static ClinicData Seeded()
    {
        var d = new ClinicData();
        (string Name, string Phone, string? Email, string? Dob, string Created)[] clients =
        [
            ("Amelia Hart", "555-0101", "amelia.hart@example.com", "1986-04-12", "2024-03-01T09:00:00"),
            ("Daniel Okoro", "555-0102", "d.okoro@example.com", "1979-11-30", "2024-03-04T10:15:00"),
            ("Sofia Marin", "555-0103", null, "1992-07-08", "2024-04-17T14:20:00"),
            ("Liam Adams", "555-0104", "liam.adams@example.com", null, "2024-05-02T08:45:00"),
            ("Grace Kim", "555-0105", "grace.kim@example.com", "2001-01-23", "2024-06-11T16:05:00"),
            ("Mateo Silva", "555-0106", null, "1968-09-14", "2024-08-29T11:30:00"),
            ("Hannah Weber", "555-0107", "h.weber@example.com", "1995-02-03", "2024-10-07T13:10:00"),
            ("Noah Brennan", "555-0108", "noah.b@example.com", "1988-12-19", "2025-01-15T09:40:00"),
        ];
        foreach (var c in clients)
        {
            d.Clients.Add(new ClientRow
            {
                Id = d.NextClientId(), FullName = c.Name, Phone = c.Phone, Email = c.Email,
                DateOfBirth = c.Dob is null ? null : DateTime.Parse(c.Dob, System.Globalization.CultureInfo.InvariantCulture),
                CreatedAt = DateTime.Parse(c.Created, System.Globalization.CultureInfo.InvariantCulture)
            });
        }

        var today = DateTime.Now.Date;   // as legacy schema.sql: GETDATE() on the server
        (int Client, string Doctor, int From, int To, string Reason, string Status)[] appts =
        [
            (1, "Dr. Amara Reyes", 540, 570, "Annual check-up", "Booked"),
            (4, "Dr. Amara Reyes", 570, 600, "Follow-up", "Booked"),
            (5, "Dr. Jonas Lindqvist", 600, 645, "Mole check", "Booked"),
            (2, "Dr. Mei Tanaka", 660, 690, "Vaccination", "Booked"),
            (3, "Dr. Amara Reyes", 780, 810, "Blood test results", "Booked"),
            (6, "Dr. Jonas Lindqvist", 840, 870, "Back pain", "Cancelled"),
        ];
        foreach (var a in appts)
        {
            d.Appointments.Add(new AppointmentRow
            {
                Id = d.NextAppointmentId(), ClientId = a.Client, Doctor = a.Doctor,
                Start = today.AddMinutes(a.From), End = today.AddMinutes(a.To), Reason = a.Reason, Status = a.Status,
                CreatedAt = DateTime.Now
            });
        }
        return d;
    }
}

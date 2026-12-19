using System.Globalization;
using ClinicDesk.Api.Domain;

namespace ClinicDesk.Api.Storage;

/// <summary>The same sample rows as legacy/ClinicDesk.Web/App_Data/schema.sql (fictional people).</summary>
public static class SeedData
{
    public static (List<Client> Clients, List<Appointment> Appointments) Create(ClinicClock clock)
    {
        (string Name, string Phone, string? Email, string? Dob, string Created)[] rows =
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
        var clients = rows.Select((r, i) => new Client(i + 1, r.Name, r.Phone, r.Email,
            r.Dob is null ? null : DateOnly.ParseExact(r.Dob, "yyyy-MM-dd", CultureInfo.InvariantCulture),
            clock.FromClinicTime(DateTime.ParseExact(r.Created, "yyyy-MM-ddTHH:mm:ss", CultureInfo.InvariantCulture)))).ToList();

        var today = clock.Today.ToDateTime(TimeOnly.MinValue);
        var now = clock.Now;
        (int Client, string Doctor, int From, int To, string Reason, AppointmentStatus Status)[] appts =
        [
            (1, "Dr. Amara Reyes", 540, 570, "Annual check-up", AppointmentStatus.Booked),
            (4, "Dr. Amara Reyes", 570, 600, "Follow-up", AppointmentStatus.Booked),
            (5, "Dr. Jonas Lindqvist", 600, 645, "Mole check", AppointmentStatus.Booked),
            (2, "Dr. Mei Tanaka", 660, 690, "Vaccination", AppointmentStatus.Booked),
            (3, "Dr. Amara Reyes", 780, 810, "Blood test results", AppointmentStatus.Booked),
            (6, "Dr. Jonas Lindqvist", 840, 870, "Back pain", AppointmentStatus.Cancelled),
        ];
        var appointments = appts.Select((a, i) => new Appointment(i + 1, a.Client, a.Doctor,
            clock.FromClinicTime(today.AddMinutes(a.From)), clock.FromClinicTime(today.AddMinutes(a.To)), a.Reason, a.Status, now)).ToList();
        return (clients, appointments);
    }
}

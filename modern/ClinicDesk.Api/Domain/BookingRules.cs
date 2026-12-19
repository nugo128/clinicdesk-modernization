namespace ClinicDesk.Api.Domain;

/// <summary>The double-booking rule. In the legacy app this lived inside AppointmentsController.</summary>
public static class BookingRules
{
    /// <summary>
    /// Do two time ranges clash? Legacy semantics, kept for now: closed ranges (&lt;= / &gt;=), so a slot that
    /// starts exactly when another ends counts as a clash (problem #3).
    /// </summary>
    public static bool Overlaps(DateTimeOffset start, DateTimeOffset end, DateTimeOffset otherStart, DateTimeOffset otherEnd) =>
        start <= otherEnd && end >= otherStart;

    /// <summary>The first booked appointment of the same doctor that clashes with the candidate, if any.</summary>
    public static Appointment? FindClash(IEnumerable<Appointment> existing, string doctor, DateTimeOffset start, DateTimeOffset end) =>
        existing.FirstOrDefault(a => a.Status == AppointmentStatus.Booked
                                     && string.Equals(a.Doctor, doctor, StringComparison.OrdinalIgnoreCase)
                                     && Overlaps(start, end, a.Start, a.End));
}

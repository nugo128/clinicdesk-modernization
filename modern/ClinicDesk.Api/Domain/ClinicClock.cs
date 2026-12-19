namespace ClinicDesk.Api.Domain;

/// <summary>
/// The one place that knows what "now" and "today" mean. Everything else works with instants (DateTimeOffset).
/// </summary>
public sealed class ClinicClock(TimeProvider time, TimeZoneInfo zone)
{
    public TimeZoneInfo Zone { get; } = zone;

    public DateTimeOffset Now => TimeZoneInfo.ConvertTime(time.GetUtcNow(), Zone);

    public DateOnly Today => DateOnly.FromDateTime(Now.DateTime);

    /// <summary>A wall-clock time at the clinic (what v1 callers send) as an instant.</summary>
    public DateTimeOffset FromClinicTime(DateTime local)
    {
        var unspecified = DateTime.SpecifyKind(local, DateTimeKind.Unspecified);
        return new DateTimeOffset(unspecified, Zone.GetUtcOffset(unspecified));
    }

    /// <summary>An instant shown as clinic wall-clock time, with the clinic's offset.</summary>
    public DateTimeOffset ToClinicTime(DateTimeOffset instant) => TimeZoneInfo.ConvertTime(instant, Zone);

    /// <summary>[start, end) of a clinic calendar day as instants.</summary>
    public (DateTimeOffset From, DateTimeOffset To) DayRange(DateOnly day) =>
        (FromClinicTime(day.ToDateTime(TimeOnly.MinValue)), FromClinicTime(day.AddDays(1).ToDateTime(TimeOnly.MinValue)));
}

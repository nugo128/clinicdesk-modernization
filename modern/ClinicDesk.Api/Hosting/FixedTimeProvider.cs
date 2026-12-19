namespace ClinicDesk.Api.Hosting;

/// <summary>A frozen clock for tests (Clinic:FixedNow). Never registered in Production.</summary>
public sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => utcNow;
}

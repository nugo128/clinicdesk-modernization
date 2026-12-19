namespace ClinicDesk.Api.Application;

public enum Failure { NotFound, Invalid, DurationNotPositive, InPast, Clash, UnknownClient }

/// <summary>Result of a use case. Each API version maps failures to its own status codes and bodies.</summary>
public sealed record Outcome<T>(T? Value, Failure? Error, IDictionary<string, string[]>? Errors = null, string? Detail = null)
{
    public bool Ok => Error is null;
}

public static class Outcome
{
    public static Outcome<T> Success<T>(T value) => new(value, null);
    public static Outcome<T> Fail<T>(Failure error, string? detail = null) => new(default, error, null, detail);
    public static Outcome<T> Invalid<T>(IDictionary<string, string[]> errors) => new(default, Failure.Invalid, errors);
}

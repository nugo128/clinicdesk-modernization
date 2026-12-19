using ClinicDesk.Api.Application;

namespace ClinicDesk.Api.Endpoints.V1;

/// <summary>Maps use-case failures to the exact v1 (Web API 2) responses.</summary>
public static class V1Errors
{
    public static IResult From<T>(Outcome<T> outcome) => outcome.Error switch
    {
        Failure.NotFound => Results.NotFound(),
        Failure.DurationNotPositive => V1Json.Message(StatusCodes.Status400BadRequest, "Duration must be positive."),
        Failure.InPast => V1Json.Message(StatusCodes.Status400BadRequest, "Cannot book in the past."),
        Failure.Clash => V1Json.Message(StatusCodes.Status409Conflict, "This time slot is already booked."),
        // Legacy contract (problem #6): validation failures surfaced as 500 from the database. Kept until the
        // behaviour-change commit, so this refactor changes no observable behaviour.
        Failure.Invalid or Failure.UnknownClient => throw new InvalidOperationException("legacy: constraint violation"),
        _ => throw new InvalidOperationException($"unmapped failure {outcome.Error}")
    };
}

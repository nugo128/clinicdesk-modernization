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
        // Behaviour change BC-1 (problem #6, docs/RISKS.md): validation failures are 400 ProblemDetails, not 500.
        Failure.Invalid => Results.ValidationProblem(outcome.Errors!),
        Failure.UnknownClient => Results.ValidationProblem(new Dictionary<string, string[]> { ["ClientId"] = ["The client does not exist."] }),
        _ => throw new InvalidOperationException($"unmapped failure {outcome.Error}")
    };
}

using System.Text.Json;
using ClinicDesk.Api.Application;
using ClinicDesk.Api.Domain;

namespace ClinicDesk.Api.Endpoints.V1;

/// <summary>/api/clients, v1 contract (PascalCase, legacy dates). Kept byte-compatible for old callers.</summary>
public static class ClientsV1
{
    public sealed record ClientDto(int Id, string FullName, string? Phone, string? Email, DateTime? DateOfBirth, DateTime CreatedAt);

    public sealed class ClientBody
    {
        public string? FullName { get; set; }
        public string? Phone { get; set; }
        public string? Email { get; set; }
        public DateTime? DateOfBirth { get; set; }
    }

    public static IEndpointRouteBuilder MapClientsV1(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/clients");

        g.MapGet("", async (string? search, ClinicService svc, CancellationToken ct) =>
            Results.Json((await svc.SearchClientsAsync(search, ct)).Select(c => ToDto(c, svc.Clock)), V1Json.Options));

        g.MapGet("{id:int}", async (int id, ClinicService svc, CancellationToken ct) =>
            await svc.GetClientAsync(id, ct) is { } c ? Results.Json(ToDto(c, svc.Clock), V1Json.Options) : Results.NotFound());

        g.MapPost("", async (HttpRequest req, ClinicService svc, CancellationToken ct) =>
        {
            var outcome = await svc.CreateClientAsync(Draft(await ReadBody(req, ct)), ValidationLevel.Legacy, ct);
            return outcome.Ok ? Results.Json(ToDto(outcome.Value!, svc.Clock), V1Json.Options, statusCode: StatusCodes.Status201Created) : V1Errors.From(outcome);
        });

        g.MapPut("{id:int}", async (int id, HttpRequest req, ClinicService svc, CancellationToken ct) =>
        {
            var outcome = await svc.UpdateClientAsync(id, Draft(await ReadBody(req, ct)), ValidationLevel.Legacy, ct);
            return outcome.Ok ? Results.Json(ToDto(outcome.Value!, svc.Clock), V1Json.Options) : V1Errors.From(outcome);
        });

        return app;
    }

    private static async Task<ClientBody?> ReadBody(HttpRequest req, CancellationToken ct) =>
        req.ContentLength == 0 ? null : await JsonSerializer.DeserializeAsync<ClientBody>(req.Body, V1Json.Options, ct);

    private static ClientDraft Draft(ClientBody? b) =>
        new(b?.FullName, b?.Phone, b?.Email, b?.DateOfBirth is { } d ? DateOnly.FromDateTime(d) : null);

    private static ClientDto ToDto(Client c, ClinicClock clock) =>
        new(c.Id, c.FullName, c.Phone, c.Email, c.DateOfBirth?.ToDateTime(TimeOnly.MinValue), clock.ToClinicTime(c.CreatedAt).DateTime);
}

using System.Text.Json;
using ClinicDesk.Api.Data;

namespace ClinicDesk.Api.Endpoints.V1;

/// <summary>
/// /api/clients, v1 contract. M2: a faithful port of the legacy ClientsController (same status codes,
/// same bodies, same 500 for a missing or empty name). Hardened in M3.
/// </summary>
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

        g.MapGet("", (string? search, ClinicData db) =>
        {
            lock (db.Sync)
            {
                IEnumerable<ClientRow> rows = db.Clients;
                if (!string.IsNullOrEmpty(search))
                {
                    rows = rows.Where(c => c.FullName.Contains(search, StringComparison.OrdinalIgnoreCase)
                                        || (c.Phone ?? "").Contains(search, StringComparison.OrdinalIgnoreCase));
                }
                var list = rows.OrderBy(c => c.FullName, StringComparer.OrdinalIgnoreCase).ThenBy(c => c.Id).Select(ToDto).ToList();
                return Results.Json(list, V1Json.Options);
            }
        });

        g.MapGet("{id:int}", (int id, ClinicData db) =>
        {
            lock (db.Sync)
            {
                var row = db.Clients.FirstOrDefault(c => c.Id == id);
                return row is null ? Results.NotFound() : Results.Json(ToDto(row), V1Json.Options);
            }
        });

        g.MapPost("", async (HttpRequest req, ClinicData db) =>
        {
            var body = await ReadBody(req);
            var name = body!.FullName!.Trim();                 // legacy: NullReferenceException -> 500
            lock (db.Sync)
            {
                if (name.Length == 0) throw new InvalidOperationException("CHECK constraint on FullName");   // legacy: SqlException -> 500
                var row = new ClientRow
                {
                    Id = db.NextClientId(), FullName = name, Phone = body.Phone ?? "",
                    Email = string.IsNullOrEmpty(body.Email) ? null : body.Email,
                    DateOfBirth = body.DateOfBirth?.Date, CreatedAt = DateTime.Now
                };
                db.Clients.Add(row);
                return Results.Json(ToDto(row), V1Json.Options, statusCode: StatusCodes.Status201Created);
            }
        });

        g.MapPut("{id:int}", async (int id, HttpRequest req, ClinicData db) =>
        {
            var body = await ReadBody(req);
            var name = body!.FullName!.Trim();
            lock (db.Sync)
            {
                var row = db.Clients.FirstOrDefault(c => c.Id == id);
                if (row is null) return Results.NotFound();
                if (name.Length == 0) throw new InvalidOperationException("CHECK constraint on FullName");
                row.FullName = name;
                row.Phone = body.Phone ?? "";
                row.Email = string.IsNullOrEmpty(body.Email) ? null : body.Email;
                row.DateOfBirth = body.DateOfBirth?.Date;
                return Results.Json(ToDto(row), V1Json.Options);
            }
        });

        return app;
    }

    private static async Task<ClientBody?> ReadBody(HttpRequest req) =>
        req.ContentLength == 0 ? null : await JsonSerializer.DeserializeAsync<ClientBody>(req.Body, V1Json.Options, req.HttpContext.RequestAborted);

    private static ClientDto ToDto(ClientRow r) => new(r.Id, r.FullName, r.Phone, r.Email, r.DateOfBirth, r.CreatedAt);
}

# Legacy double (spec-derived, NOT the real legacy binary)

The real legacy back end needs Windows, IIS Express and SQL Server LocalDB, so it cannot run on a Linux
laptop or the Ubuntu CI runner. To still run the characterization suite before any migration code exists,
`server.mjs` is a line-by-line **transcription of the C# controllers** in
`legacy/ClinicDesk.Web/Controllers/Api/` to Node, on SQLite (`node:sqlite`):

- the same routes, status codes and error bodies as Web API 2 (`{"Message": ...}`, empty 404 bodies),
- the same SQL text, **built by joining strings** (so the SQL-injection defect is real in the double too),
- the same `<=` overlap check, the same `DateTime.Now`-style local clock, the same JSON settings
  (PascalCase, `yyyy-MM-ddTHH:mm:ss`, nulls included).

Differences that cannot be avoided: SQLite instead of SQL Server (`N'...'` literals, `GETDATE()`,
`SCOPE_IDENTITY()` are replaced with SQLite equivalents). The real binary is exercised by
`.github/workflows/legacy-windows.yml` (manual, experimental), using the same test suite.

It also serves the legacy AngularJS UI as static files, like IIS did.

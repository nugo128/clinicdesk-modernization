# Decisions (short ADRs)

Each entry: context, decision, consequence. The legacy app is a **sample built for this case study**.

### ADR-1: Strangler fig at route level, not ngUpgrade
- **Context**: AngularJS and Angular can run in one page (ngUpgrade / downgradeComponent), or side by side on different routes.
- **Decision**: one host, two route spaces: Angular at `/`, the untouched AngularJS app at `/legacy/`. A screen moves as a whole.
- **Consequence**: no hybrid bootstrap, no double change detection, no `$rootScope` events leaking into new code, and the
  step back is a link. Cost: a user may see two looks during the hybrid period (in this study: one milestone).

### ADR-2: Characterization tests written in Node, outside both stacks
- **Context**: the tests must run unchanged against the legacy back end, a stand-in for it, and the new API.
- **Decision**: HTTP contract tests with `node:test` + `fetch` (no dependencies) and Playwright for the UIs.
  `BASE_URL` / `E2E_TARGET` pick the target; one page object per UI.
- **Consequence**: the same files prove "same behaviour" before and after. Golden fixtures are compared byte for byte
  after replacing only the volatile values (new ids, timestamps).

### ADR-3: An executable legacy double, because the legacy back end needs Windows/IIS
- **Context**: the legacy back end needs Windows, IIS Express and SQL Server LocalDB.
- **Decision**: `tests/legacy-double` transcribes the controllers to Node + SQLite with the same SQL strings, so the defects
  (injection, `<=` overlap, 500 on validation) are real. The real binary runs in an optional Windows workflow.
- **Consequence**: the suite ran green before any migration code existed. The fixtures are labelled as recorded from the
  double, and the README says so. Risk: a transcription mistake; mitigated by the Windows job when it is run.

### ADR-4: Keep v1 byte-compatible, add v2 next to it
- **Context**: other systems may call the old API; the new UI wants a cleaner contract.
- **Decision**: v1 keeps PascalCase, `yyyy-MM-ddTHH:mm:ss` without offset, `{"Message"}` errors and Newtonsoft-style escaping
  (`JavaScriptEncoder.UnsafeRelaxedJsonEscaping`). v2 is camelCase, ISO 8601 with the clinic's offset, RFC 9457 ProblemDetails.
  Both call the same use cases. v1 can be switched off with `Features:ApiV1`.
- **Consequence**: no big-bang client migration. Two deliberate v1 changes (BC-1, BC-2) are documented in `RISKS.md`.

### ADR-5: Shared framework only; in-memory store behind `IClinicStore`
- **Context**: keep the first version of the new API small and dependency-free, so the migration steps stay easy to review.
- **Decision**: the API uses only `Microsoft.AspNetCore.App` (Minimal APIs, DI, config, logging, health checks,
  ProblemDetails, `System.Text.Json`, `TimeProvider`). Storage is an interface with an in-memory implementation that
  can persist to a JSON file.
- **Consequence**: builds with zero packages and zero warnings. A real database (EF Core 10 + SQL Server/SQLite) goes behind
  the same interface later; that is planned, not done (see README, Limits). The in-memory store applies a change before
  writing the file; if the write fails, memory and file differ until restart. Acceptable for a demo store, not for production.

### ADR-6: Time = instants + an explicit clinic time zone
- **Context**: the legacy app used `DateTime.Now` (the server's zone).
- **Decision**: `TimeProvider` + `Clinic:TimeZone`; store `DateTimeOffset`; convert at the edges with `ClinicClock`.
  The browser never converts times: the UI works with the clinic wall-clock string the server sends.
- **Consequence**: the same answer on any server and any browser zone; covered by a UTC-server / UTC+4-clinic test.

### ADR-7: Reminders through an outbox, not inside the request
- **Decision**: the request enqueues; a `BackgroundService` sends with a timeout and logs failures.
- **Consequence**: no blocked request threads and no 500 after a saved booking. Trade-off: the in-process outbox is lost
  on restart; a durable queue would replace it in production.

### ADR-8: Angular 22 defaults: standalone, signals, zoneless, adapters per API version
- **Decision**: zoneless change detection (Angular 22 default), signals for state, new control flow, typed reactive forms,
  lazy routes, `ClinicApi` abstract class with `ClinicApiV1` (hybrid period) and `ClinicApiV2` (after cutover).
- **Consequence**: switching the whole UI to v2 was one provider line (commit "M5: Angular switches to /api/v2").

### ADR-9: Legacy host page is a static `index.html`
- **Context**: many Web API 2 apps render the shell with an MVC Razor view.
- **Decision**: the sample uses a plain `index.html` served by IIS, so the new host can serve the same file unchanged.
- **Consequence**: a real app with a Razor shell needs one extra step (render the shell once, or keep a thin MVC host
  during the hybrid period). Noted here so the sample is not mistaken for the general case.

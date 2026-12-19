# Architecture: before, during, after

> The "before" app is a **sample legacy app written for this case study**, not client code.

## 1. Before (milestone `m0`): sample legacy app

```mermaid
flowchart LR
  subgraph Browser
    UI["AngularJS 1.8 UI<br/>global script tags, $scope, jQuery in controllers,<br/>$rootScope events, Bootstrap 3"]
  end
  subgraph IIS["IIS / IIS Express (Windows only)"]
    API["ASP.NET Web API 2 on .NET Framework 4.8<br/>ClientsController, AppointmentsController<br/>(business rules inside controllers)"]
    DB["static Db helper<br/>one shared SqlConnection<br/>SQL built by joining strings"]
    SMS["SmsReminderService<br/>HttpClient .Result"]
  end
  SQL[("SQL Server LocalDB")]
  CFG["Web.config<br/>connection string + SMS API key"]
  UI -- "/api/* (PascalCase, no-offset dates)" --> API
  API --> DB --> SQL
  API --> SMS
  CFG -.-> API
```

## 2. During the strangler period (milestones `m2`–`m4`)

```mermaid
flowchart LR
  subgraph Browser
    NG["Angular 22 UI at /<br/>(screens move one at a time)"]
    OLD["AngularJS UI at /legacy/<br/>(files unchanged)"]
  end
  subgraph Host[".NET 10 host (one process, Linux/Windows/Docker)"]
    V1["/api/* v1<br/>byte-compatible with Web API 2"]
    V2["/api/v2<br/>camelCase, ISO 8601 + offset, ProblemDetails"]
    APP["ClinicService (use cases)"]
    DOM["Domain: BookingRules, validation, ClinicClock"]
    STORE["IClinicStore<br/>in-memory + JSON file"]
  end
  TESTS["Characterization suites<br/>contract (node:test) + Playwright<br/>same tests, every target"]
  NG -- "v1 adapter (M4), v2 adapter (M5)" --> V1
  NG --> V2
  OLD --> V1
  V1 --> APP
  V2 --> APP
  APP --> DOM
  APP --> STORE
  TESTS -.-> V1
  TESTS -.-> NG
  TESTS -.-> OLD
```

The legacy UI never changed: the new host serves its files from `legacy/ClinicDesk.Web` and answers its `/api/*`
calls with the same bytes the old back end produced. That is what made it safe to replace the back end first (M2)
and the screens later (M4).

## 3. After cutover (milestones `m5`–`m6`)

```mermaid
flowchart LR
  subgraph Browser
    NG["Angular 22<br/>standalone components, signals, zoneless,<br/>typed reactive forms, lazy routes"]
  end
  subgraph Container["Docker image (non-root)"]
    HOST[".NET 10 Minimal API<br/>shared framework only, no NuGet packages"]
    V2["/api/v2"]
    V1["/api/* v1<br/>Features:ApiV1 (default on, for old integrations)"]
    LEG["/legacy/ UI<br/>LegacyUi:Enabled (default off, rollback path)"]
    OUT["Reminder outbox + background worker"]
    HEALTH["/health"]
  end
  DATA[("JSON data file<br/>/data volume")]
  GW["SMS gateway<br/>URL + key from env"]
  NG --> V2
  HOST --- V2 & V1 & LEG & HEALTH
  V2 --> DATA
  OUT -.-> GW
```

## 4. Request path of a booking (after)

```mermaid
sequenceDiagram
  participant U as Angular (BookingDialog)
  participant E as /api/v2/appointments
  participant S as ClinicService
  participant R as BookingRules
  participant T as IClinicStore
  participant O as Reminder outbox
  U->>E: POST {clientId, doctor, start: "2031-03-10T10:00", durationMinutes}
  E->>S: BookingRequest (start converted with ClinicClock)
  S->>S: validate (strict), reject past (clinic time)
  S->>T: BookAsync(candidate)
  T->>R: FindClash (half-open [start, end)) under the store lock
  T-->>S: booked or clash
  S->>O: enqueue reminder (no waiting on the SMS gateway)
  E-->>U: 201 + appointment, or 409 ProblemDetails naming the clash
```

## Where things live
| Path | What |
|---|---|
| `legacy/` | The frozen sample legacy app (unchanged since milestone `m1`, commit `d621349`) |
| `modern/ClinicDesk.Api/Domain` | Models, `BookingRules`, validation, `ClinicClock` |
| `modern/ClinicDesk.Api/Application` | `ClinicService` (use cases shared by v1 and v2) |
| `modern/ClinicDesk.Api/Storage` | `IClinicStore`, in-memory store with JSON persistence, seed data |
| `modern/ClinicDesk.Api/Endpoints/V1`, `V2` | Wire formats only; no rules |
| `modern/ClinicDesk.Api/Hosting` | Legacy/modern UI hosting, health check, test clock |
| `modern/ClinicDesk.Api/Reminders` | Outbox, worker, SMS senders |
| `modern/clinicdesk-web` | Angular 22 app; `core/clinic-api*.ts` are the API adapters |
| `tests/contract` | HTTP characterization + new-contract tests (any back end via `BASE_URL`) |
| `tests/e2e` | Playwright scenarios + one page object per UI |
| `tests/legacy-double` | Spec-derived Node + SQLite transcription of the legacy controllers |
| `tools/metrics` | Every number in `docs/METRICS.md` |
| `tools/pages` | GitHub Pages build and the in-browser mock API |

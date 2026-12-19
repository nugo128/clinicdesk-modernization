# ClinicDesk: upgrading a legacy .NET + AngularJS app, tests first

**A sample legacy app (.NET Framework 4.8 Web API 2 + AngularJS 1.8) moved to .NET 10 + Angular 22 in small, recorded steps,
with the old behaviour pinned by tests before any code changed, 8 known problems fixed, and every number measured.**

[![ci](https://github.com/nugo128/clinicdesk-modernization/actions/workflows/ci.yml/badge.svg)](https://github.com/nugo128/clinicdesk-modernization/actions/workflows/ci.yml)
![.NET 10](https://img.shields.io/badge/.NET-10-512BD4)
![Angular 22](https://img.shields.io/badge/Angular-22-DD0031)
![Playwright](https://img.shields.io/badge/tests-Playwright%20%2B%20node%3Atest-2EAD33)

**Live demo (both UIs side by side):** https://nugo128.github.io/clinicdesk-modernization/

> **About the "before" app.** The legacy app in `legacy/` is a **sample written for this case study** to show the
> process end to end. It is not client code and contains no client data or names. Its problems (string-built SQL,
> rules in controllers, `DateTime.Now`, `.Result`, secrets in `Web.config`, `$scope` + jQuery) are typical of
> older enterprise apps, and were put in on purpose.
>
> **The legacy back end itself was not executed for this study** (it needs Windows, IIS and SQL Server). Its v1 API
> behaviour was recorded from [`tests/legacy-double`](tests/legacy-double), a Node + SQLite transcription of the same
> controllers with the same SQL strings. The legacy **UI** is the real AngularJS code and does run. See [Limits](#limits-of-this-demo-read-before-quoting-any-number).

## Before and after

| | Before (sample legacy) | After |
|---|---|---|
| Back end | ASP.NET Web API 2, .NET Framework 4.8, Windows/IIS only | .NET 10 Minimal API, runs on Linux/Windows/Docker, **0 NuGet packages, 0 build warnings** |
| Front end | AngularJS 1.8.3 (end of life Jan 2022), jQuery 3.4.1, Bootstrap 3, 13 script/style tags, no build | Angular 22: standalone components, signals, zoneless, typed reactive forms, lazy routes |
| API | one format, 500 on bad input | v1 kept byte-compatible **with the recorded v1 contract** for old callers + new `/api/v2` (ProblemDetails) |
| Tests | none | 48 HTTP contract tests (6 of them in time-zone and cutover scenario runs), 5 UI scenarios run on **both** UIs, 15 Angular unit tests |
| Front-end JS shipped (gzip) | 107.2 KB | **87.7 KB** initial (+25.4 KB lazy, loaded per screen) |
| Front-end CSS shipped (gzip) | 19.4 KB | **3.4 KB** |
| Requests on first load (Clients screen) | 19 | **9** |
| Time until client data is on screen (local, median of 20) | 138.7 ms | 146.3 ms: about the same, no speed-up claimed (separate runs vary by tens of ms either way) |
| Known vulnerabilities in front-end deps (`npm audit`) | 1 high, 2 moderate | **0** |

Numbers come from [`docs/METRICS.md`](docs/METRICS.md) (scripts in `tools/metrics/`, measured on 2026-12-19 (UTC) on a 2-core Linux VM).
Page-load timings and API throughput are there too, with what they do and do not show.

| Before | After |
|---|---|
| ![Legacy appointments screen](docs/screenshots/before-appointments.png) | ![New appointments screen](docs/screenshots/after-appointments.png) |
| ![Legacy double-booking error](docs/screenshots/before-double-booking.png) | ![New double-booking error names the clash](docs/screenshots/after-double-booking.png) |
| ![Legacy client form](docs/screenshots/before-clients.png) | ![New clients master-detail](docs/screenshots/after-clients.png) |

<p><img src="docs/screenshots/after-appointments-dark.png" width="62%" alt="Dark theme"> <img src="docs/screenshots/after-phone.png" width="22%" alt="Phone layout: agenda cards"></p>

## How it was done: 6 steps (each one a [milestone commit](docs/MILESTONES.md))

```mermaid
flowchart LR
  m0["m0<br/>import legacy"] --> m1["m1<br/>tests first"] --> m2["m2<br/>new back end,<br/>same bytes"] --> m3["m3<br/>harden + v2"] --> m4["m4<br/>new screens,<br/>one by one"] --> m5["m5<br/>cutover"] --> m6["m6<br/>prove it"]
```

1. **Pin the current behaviour** (`m1`). Before touching code: 28 HTTP contract tests with golden fixtures (recorded from
   the legacy double) compared **byte for byte**, and 5 UI scenarios (search, create client, book, double-book, cancel). Wrong behaviour was recorded
   too and labelled `@legacy-behaviour`, so fixing it later is a visible decision, not an accident.
2. **Replace the back end behind the same contract** (`m2`). A .NET 10 host answers `/api/*` with the same bytes and
   serves the old AngularJS files unchanged. The test files did not change (`git diff d621349 d4d171e -- tests/` is empty).
3. **Harden it** (`m3`): domain layer, async storage interface, clinic time zone, background reminders, config from
   the environment, health check, structured logs, and a new `/api/v2`. Two behaviour fixes, each in its own
   `behaviour change:` commit with the test change and a note in [`RISKS.md`](docs/RISKS.md).
4. **Move the screens** (`m4`): Angular at `/`, the old UI at `/legacy/`. Clients first (Appointments linked to the old
   screen), then Appointments. The same Playwright scenarios run against **both** UIs through one page object each.
5. **Cut over** (`m5`): Angular switches to v2 (one provider line); the old UI is off by default but can be switched back
   on with one setting; v1 stays on for old integrations behind `Features:ApiV1`. `legacy/` untouched since `m1` (CI checks it against commit `d621349`).
6. **Prove it** (`m6`): metrics, diagrams, Docker image, CI, the live side-by-side demo.

More: [milestones](docs/MILESTONES.md) · [migration plan](docs/MIGRATION_PLAN.md) · [architecture + diagrams](docs/ARCHITECTURE.md) · [decisions](docs/DECISIONS.md) · [risks](docs/RISKS.md) · [metrics](docs/METRICS.md)

```mermaid
flowchart LR
  subgraph during["During the move (m2-m4)"]
    NG["Angular 22 at /"] --> V2["/api/v2"]
    OLD["AngularJS at /legacy/<br/>(files unchanged)"] --> V1["/api/* v1<br/>(same bytes as Web API 2)"]
    V1 --> CORE["ClinicService + Domain<br/>(.NET 10)"]
    V2 --> CORE
  end
  T["one test suite,<br/>every target"] -.-> V1
  T -.-> NG
  T -.-> OLD
```

## What was fixed

| # | Problem in the sample legacy app | Fix | Commit |
|---|---|---|---|
| 1 | SQL injection: `search` and every insert built by joining strings (an apostrophe in a name was a 500) | No query text at all: values are passed as values behind `IClinicStore`; injection and `O'Brien` tests required | [`5c75d6b`](https://github.com/nugo128/clinicdesk-modernization/commit/5c75d6bfb3b8ff849be45dd9570fdb143d171820), [`515869e`](https://github.com/nugo128/clinicdesk-modernization/commit/515869effc2a87c7792b738ad5ca482b4cce4ad2) |
| 2 | Double-booking rule inside the controller | `Domain/BookingRules`, checked and inserted atomically by the store | [`87c9bf0`](https://github.com/nugo128/clinicdesk-modernization/commit/87c9bf0abb33757dfac163f6c1e931e7e9ffb739) |
| 3 | Overlap check used `<=`: 10:30 after 10:00–10:30 was rejected | Half-open ranges `[start, end)` (behaviour change BC-2) | [`87d3af7`](https://github.com/nugo128/clinicdesk-modernization/commit/87d3af798e5548b647ee14e04ff1f0a38d1b0306) |
| 4 | `DateTime.Now`: wrong "today" and "in the past" when server and clinic zones differ | `TimeProvider` + `Clinic:TimeZone` + `DateTimeOffset`; UI takes "today" from the server | [`d8615c8`](https://github.com/nugo128/clinicdesk-modernization/commit/d8615c8577685b97272a19a44efb2f233c935de5), [`3f99e4d`](https://github.com/nugo128/clinicdesk-modernization/commit/3f99e4df7b5a34785b919aad49b6df36e75657f9) |
| 5 | `HttpClient ... .Result` for SMS inside the request | Outbox + background worker with timeout | [`7ff3cc9`](https://github.com/nugo128/clinicdesk-modernization/commit/7ff3cc96ca21fe1055896e5453db862d1c37529f) |
| 6 | No server validation: empty name = HTTP 500 | 400 ProblemDetails with field errors (behaviour change BC-1) | [`f98b5c6`](https://github.com/nugo128/clinicdesk-modernization/commit/f98b5c66e692fe178bc7b0ffdc6a5b90aaad66f8) |
| 7 | Secrets in `Web.config`, one static `SqlConnection` | Settings and secrets from env (fail fast if missing); async store with its own lock replaces the shared connection; `/health`; JSON logs | [`a511f2f`](https://github.com/nugo128/clinicdesk-modernization/commit/a511f2f2d2d2640e72cfc88a6140339aeb540e0f) |
| 8 | `$scope` soup, jQuery in controllers, `$rootScope` events, global scripts | Angular 22 standalone components + signals, typed forms, API adapters | [`25fa660`](https://github.com/nugo128/clinicdesk-modernization/commit/25fa660b1779a4ec7a80d2ed0b93fe47a2f52ab4), [`6638302`](https://github.com/nugo128/clinicdesk-modernization/commit/663830275fad74515426d79d54fd46e74f7dc9fb) |

## Risks and how they were handled
- **Behaviour drift**: characterization tests first; same tests on every target; byte-for-byte fixtures.
- **Breaking other callers**: v1 kept byte-compatible; v2 added beside it; v1 can be turned off by config.
- **Deliberate changes** (500 → 400, back-to-back bookings): one commit each, tests show old and new side by side.
- **Time zones**: one clock for the whole app; tested with a UTC server and a UTC+4 clinic.
- **Hybrid period**: route-level strangler instead of ngUpgrade (why: [ADR-1](docs/DECISIONS.md)).
- **Rollback**: every [milestone](docs/MILESTONES.md) is a commit that builds and tests green; old UI and v1 API are config switches.
- **Vulnerable dependencies**: 3 `npm audit` findings in the legacy libraries (1 high), 0 after.

Details: [`docs/RISKS.md`](docs/RISKS.md).

## Run it

Requirements: .NET 10 SDK, Node 22.13+.

```bash
npm ci && npm --prefix modern/clinicdesk-web ci
npm run build                       # Angular production build + .NET 10 Release build
npm start                           # http://localhost:5080  (Development: data saved to App_Data/clinic.json)
```

Tests:

```bash
npx playwright install chromium
npm run test:web                    # Angular unit tests (Vitest)
npm run test:e2e                    # starts the .NET host; 5 scenarios on the legacy UI and on Angular
# contract suite against any back end:
npm run legacy:double &             # spec-derived legacy double on :5100
CONTRACT_TARGET=legacy BASE_URL=http://127.0.0.1:5100 npm run test:contract
ASPNETCORE_ENVIRONMENT=Testing dotnet run --project modern/ClinicDesk.Api -c Release --no-launch-profile -- --urls http://127.0.0.1:5200 &
BASE_URL=http://127.0.0.1:5200 npm run test:contract
```

Docker (built and smoke-tested in CI):

```bash
docker build -f modern/Dockerfile -t clinicdesk .
docker run -p 8080:8080 -v clinicdesk-data:/data clinicdesk    # http://localhost:8080
```

Useful settings (environment variables): `Clinic__TimeZone` (default `Europe/London`), `Storage__DataFile`,
`Features__ApiV1` (default `true`), `LegacyUi__Enabled` (default `false`), `Sms__Enabled`, `Sms__GatewayUrl`, `Sms__ApiKey`.

## Limits of this demo (read before quoting any number)
- **The real legacy back end was not executed for this study.** It needs Windows, IIS Express and SQL Server LocalDB. The contract fixtures were
  recorded from `tests/legacy-double`, a Node + SQLite transcription of the C# controllers with the same SQL strings
  (spec-derived, not the original binary). `.github/workflows/legacy-windows.yml` builds and tests the real one; it is
  manual and experimental and had not been run at the time of writing.
- **No legacy back-end performance numbers**, so no before/after claim for the API. The .NET 10 throughput in METRICS is for
  an in-memory store on one machine, not a production estimate.
- **Storage is in memory (optionally a JSON file)**, single instance. This version uses only the .NET shared framework;
  EF Core 10 with a real database, and xUnit tests, are a planned next step.
- **Page-load numbers** are local loopback in headless Chromium (the numbers in METRICS were taken with Chrome for Testing 158 on a 2-core Linux VM),
  with mocked API data: they compare the two front ends, they are not real-user timings.
- **The live demo uses an in-browser mock API** (labelled in both panes), not the .NET API.
- **No login/permissions**: the sample legacy app had none, and adding them was out of scope.
- **Daylight-saving gaps** (a booking at 02:30 on the spring-forward night) use .NET's default rule; a real clinic would decide this.
- The Docker image is built and smoke-tested by the CI `docker` job, not on a developer machine.

## Have an older .NET or AngularJS app?
I do this kind of work: AngularJS or old Angular to current Angular, .NET Framework to .NET 10, fixing and extending
existing apps, with tests first so nothing breaks on the way. More of my work: [github.com/nugo128](https://github.com/nugo128).

---
Licence: MIT. The legacy sample, the sample data and every person and clinic name in it are fictional.

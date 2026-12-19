# Risks and how they were handled

The legacy app in this repo is a **sample built for this case study**. The risks are the ones every real upgrade of
this kind has; each one below says what was done about it in this repo and where to see it.

## 1. Behaviour drift (the new system quietly does something different)
- **Characterization tests first** (milestone `m1`, commit `d621349`): 28 HTTP contract tests (26 on current behaviour, 2 known-defect probes) with golden fixtures compared byte for byte,
  plus 5 UI scenarios, all recorded before any migration code existed.
- The same suites ran unchanged against the .NET 10 API at `m2` (`git diff d621349 d4d171e -- tests/` is empty).
- Wrong legacy behaviour was recorded too (tests named `@legacy-behaviour`), so fixing it is a visible, deliberate step.

## 2. Contract break for other callers
- `/api/*` (v1) keeps the legacy wire format: PascalCase, `yyyy-MM-ddTHH:mm:ss` without offset, `{"Message": ...}` errors,
  empty 404 bodies, Newtonsoft-style escaping. Checked by the golden fixtures.
- The new UI uses `/api/v2` (camelCase, ISO 8601 with offset, ProblemDetails). v1 stays on behind `Features:ApiV1`
  (default `true`) until every old integration has moved; switching it off is a config change, not a deploy.

## 3. Intentional behaviour changes (each in its own `behaviour change:` commit)
| # | Change | Old (legacy) | New | Who could notice |
|---|---|---|---|---|
| <a id="bc-validation"></a>BC-1 | Validation (problem #6) | Empty/missing client name, unknown client id, bad `date` → **500** `{"Message":"An error has occurred."}` | **400** `application/problem+json` with an `errors` map | Callers that retried on 500. The legacy UI shows its generic "Save failed." for any non-`Message` error, so the hybrid period is safe. |
| <a id="bc-boundary"></a>BC-2 | Back-to-back bookings (problem #3) | 10:30 after a 10:00–10:30 slot → **409** | **201** (ranges are half-open `[start, end)`) | Front desk can now book consecutive slots, which is what they expected. |
The contract tests show both sides: with `CONTRACT_TARGET=legacy` they assert the old behaviour (used against the legacy double and the Windows job), otherwise the new one.

## 4. Dates and time zones
- Legacy used `DateTime.Now`, the web server's zone. If the server runs in UTC and the clinic does not, "today" and
  "in the past" are wrong for some hours every day.
- Now: `TimeProvider` + an explicit `Clinic:TimeZone`; instants are stored as `DateTimeOffset`.
  v1 still speaks clinic wall-clock time, so old callers see no difference. Test: `tests/contract/clinic-time.test.mjs`
  (UTC server, clinic at UTC+4, frozen clock).
- Open point for a real project: daylight-saving gaps/overlaps (a 02:30 booking on the spring-forward night). v2 uses the
  zone's standard offset rule from .NET; a real clinic would want a product decision here.

## 5. Data migration
- The modern store keeps the same columns as `App_Data/schema.sql`, plus explicit time zone handling.
- Plan for a real database: export with one `SELECT` per table to JSON, import through `IClinicStore`, and compare row
  counts and a checksum per table. Times are converted from clinic wall-clock to instants with `ClinicClock.FromClinicTime`.
  _Not executed in this study_: it needs the real SQL Server database (see README, Limits).

## 6. The hybrid period (old and new UI side by side)
- **Route-level strangler**, not ngUpgrade: the .NET host serves Angular at `/` and the untouched AngularJS app at
  `/legacy/`. Each screen moves as a whole (Clients first, then Appointments).
- Why not ngUpgrade: it loads both frameworks in one page (bigger bundle, two change-detection systems, shared
  `$rootScope` events leaking into new code). With route-level switching each screen runs on one framework only,
  and the step back is a link change.
- Both UIs pass the same Playwright scenarios through one page object each, so "the new screen does what the old one did" is tested.

## 7. Rollback
- Every milestone (`m0` … `m6`, commits listed in `docs/MILESTONES.md`) builds and tests green on its own.
- After cutover the legacy UI is still in the repo and can be served again with `LegacyUi:Enabled=true` (config only).
- v1 API can be switched off and on with `Features:ApiV1`.

## 8. Dependency CVEs
- `npm audit` before/after is in `docs/METRICS.md` (legacy vendor libraries: AngularJS 1.8.3 is end-of-life with open advisories).
- The .NET 10 API uses only the shared framework (no NuGet packages), so its dependency surface is the runtime itself,
  patched with the monthly .NET updates.

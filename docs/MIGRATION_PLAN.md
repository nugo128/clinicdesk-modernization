# Migration plan

The app (a **sample legacy app built for this case study**) is upgraded in small steps; the commit of each milestone is listed in [MILESTONES.md](MILESTONES.md).
Every step ends with a check, and every step can be deployed and rolled back on its own.
Strategy: **strangler fig** at the route level (old and new run side by side behind one host), with
**characterization tests first** so we know exactly what "the same behaviour" means before changing anything.

| Milestone | Step | Check before moving on |
|---|---|---|
| `m0` | Import the legacy sample (Web API 2 + AngularJS 1.8) | Legacy UI loads from a static server; Playwright smoke |
| `m1` | Characterization tests first: v1 HTTP contract (golden fixtures), UI scenarios, baseline metrics, CI | Green against the legacy double; Windows job for the real back end (experimental) |
| `m2` | Strangler step 1: .NET 10 API serves `/api/*` **byte-compatible**; legacy UI served unchanged by the new host | Same contract + UI suites green, **no test edits** |
| `m3` | Harden the back end: domain layer, `IClinicStore`, validation (ProblemDetails), UTC + clinic time zone, async, config/secrets from env, health, logs, `/api/v2` | v1 green; `behaviour change:` commits for the two bug fixes; new v2 + security tests |
| `m4` | Strangler step 2: Angular 22 front end. Host sends migrated screens to Angular, the rest to `/legacy/` (Clients first, then Appointments) | The same Playwright scenarios pass on **both** UIs |
| `m5` | Cutover: legacy UI off by default, Angular on v2, v1 kept behind a flag | Full suite green; `legacy/` untouched since `m1` |
| `m6` | Prove it: metrics, diagrams, risks, README, Dockerfile, CI, GitHub Pages | Definition of done |

## Rules
- A characterization test may only change in a commit whose message starts with `behaviour change:` and links to `docs/RISKS.md`.
- `legacy/` is frozen after `m1` (checked in CI with `git diff --exit-code d621349 HEAD -- legacy/`; milestone commits in `MILESTONES.md`).
- Numbers in docs come from `tools/metrics/` scripts only.
- Test-harness changes that keep every assertion the same (gating, helpers, page objects) are allowed in normal commits.
- The history is a clean, step-by-step record of the migration; each milestone commit builds and passes its tests on its own.

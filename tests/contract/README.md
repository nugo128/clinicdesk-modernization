# Contract (characterization) suite

`node:test` + `fetch`, no dependencies. `BASE_URL` picks the back end:

| Target | BASE_URL | Where it runs |
|---|---|---|
| Legacy double (spec-derived transcription of the C# controllers) | `http://127.0.0.1:5100` | locally and in Ubuntu CI |
| Real legacy app on IIS Express | `http://localhost:8080` | `legacy-windows.yml` (manual, experimental) |
| .NET 10 API | `http://127.0.0.1:5200` | locally and in Ubuntu CI |

- Golden fixtures in `fixtures/` were recorded once from the legacy double (`RECORD_FIXTURES=1`).
  Volatile values (`Id` of new rows, `CreatedAt`) are replaced in the raw text, the rest is compared **byte for byte**.
- Tests named `@legacy-behaviour` record today's wrong behaviour on purpose. They may only change in a commit
  whose message starts with `behaviour change:` and links to `docs/RISKS.md`.
- Deliberate behaviour changes (`@behaviour-change`, see `docs/RISKS.md#3`) assert both sides:
  `CONTRACT_TARGET=legacy` checks the old behaviour (legacy double, Windows job), anything else checks the new one.
- `known-defects.test.mjs` asserts the safe behaviour: `todo` on the legacy target, required everywhere else.
- `v2.test.mjs` covers the new API (skipped on the legacy target). `clinic-time.test.mjs` needs an API started with the time-zone scenario settings (see `.github/workflows/ci.yml`).

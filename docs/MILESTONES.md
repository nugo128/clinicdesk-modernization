# Milestones

Each milestone is the last commit of a migration step. Every one builds and passes its tests on its own, so you can check it out to see the app at that point (`git checkout <sha>`).

| Milestone | Commit | What it contains |
|---|---|---|
| `m0` | [`add750c`](https://github.com/nugo128/clinicdesk-modernization/tree/add750cf4dfd56c5fdc52f2358fe6aa9c519ff31) | Sample legacy app imported (Web API 2 + AngularJS 1.8); legacy UI boots from a static server |
| `m1` | [`d621349`](https://github.com/nugo128/clinicdesk-modernization/tree/d621349308ff19354e31b12573da0e02210258c3) | Characterization tests first: v1 HTTP contract with golden fixtures, 5 UI scenarios, baseline metrics, CI. `legacy/` is frozen from here |
| `m2` | [`d4d171e`](https://github.com/nugo128/clinicdesk-modernization/tree/d4d171effa3973d9e2382c40fb0a0c6b0dd26405) | .NET 10 API serves `/api/*` byte-compatible; legacy UI served unchanged by the new host; no test edits |
| `m3` | [`515869e`](https://github.com/nugo128/clinicdesk-modernization/tree/515869effc2a87c7792b738ad5ca482b4cce4ad2) | Back end hardened: domain layer, `IClinicStore`, clinic time zone, outbox, config from env, `/health`, two behaviour changes, `/api/v2` |
| `m4` | [`6638302`](https://github.com/nugo128/clinicdesk-modernization/tree/663830275fad74515426d79d54fd46e74f7dc9fb) | Angular 22 front end: Clients, then Appointments; same scenarios pass on both UIs |
| `m5` | [`89d6f2d`](https://github.com/nugo128/clinicdesk-modernization/tree/89d6f2da8669dca61ea882b92582eed85710cca6) | Cutover: Angular on v2, legacy UI off by default, v1 behind `Features:ApiV1` |
| `m6` | [`b320266`](https://github.com/nugo128/clinicdesk-modernization/tree/b3202669e5500b184c7279e1e262ecee4bd009cf) | Proof: metrics, screenshots, Docker, Pages demo, docs |

Check that the tests did not change during the back-end swap: `git diff d621349 d4d171e -- tests/` (empty).
Check that the legacy app is frozen: `git diff d621349 HEAD -- legacy/` (empty, also checked in CI).

# legacy/ — the "before" app (sample)

> **This is a sample legacy application written for the ClinicDesk modernisation case study.**
> It is not client code. It copies patterns that are common in older enterprise apps
> (Web API 2 on .NET Framework 4.8, AngularJS 1.8, jQuery, Bootstrap 3, global script tags)
> so the upgrade process can be shown end to end. No real client, data or names are used.

This folder is **frozen**: after milestone M1 nothing here changes. The modern app lives in `../modern/`.

## What is inside
| Path | What it is |
|---|---|
| `ClinicDesk.Web/Controllers/Api/` | Web API 2 controllers: `ClientsController`, `AppointmentsController` |
| `ClinicDesk.Web/Data/Db.cs` | Static ADO.NET helper with one shared `SqlConnection` |
| `ClinicDesk.Web/Services/SmsReminderService.cs` | Fake SMS reminder call (`HttpClient ... .Result`) |
| `ClinicDesk.Web/App_Data/schema.sql` | SQL Server LocalDB schema + seed rows |
| `ClinicDesk.Web/index.html`, `Scripts/app/` | AngularJS 1.8 front end (no build step) |
| `ClinicDesk.Web/Scripts/vendor/` | AngularJS 1.8.3, angular-route 1.8.3, jQuery 3.4.1, Bootstrap 3.4.1 (as shipped by package managers at the time) |

## Known problems, kept on purpose
1. SQL injection: SQL is built by joining strings (`search`, and every insert/update).
2. Business rules in controllers: the double-booking check sits in `AppointmentsController`.
3. Boundary bug: the overlap check uses `<=` / `>=`, so 10:00–10:30 and 10:30–11:00 clash.
4. Local time: `DateTime.Now` on the web server, no clinic time zone.
5. Sync over async: `HttpClient.SendAsync(...).Result` in a request.
6. No server-side validation: a missing or empty name returns HTTP 500.
7. Secrets in `Web.config`, one static `SqlConnection` for every request.
8. Front end: `$scope` everywhere, jQuery DOM changes in controllers, `$rootScope` events, global scripts.

## Running it
- **Back end**: needs Windows, .NET Framework 4.8, MSBuild and SQL Server LocalDB
  (`nuget restore`, `msbuild`, IIS Express). This runs only in the optional `legacy-windows.yml` CI job.
- **Front end**: the AngularJS UI is plain static files. In this repo it runs against
  `tests/legacy-double/` (a Node + SQLite transcription of these controllers) or against the .NET 10 host.

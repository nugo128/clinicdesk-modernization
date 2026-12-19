// ClinicDesk API on .NET 10. Case study: modernising a SAMPLE legacy app (see /legacy, built for this case study).
using ClinicDesk.Api.Application;
using ClinicDesk.Api.Domain;
using ClinicDesk.Api.Endpoints.V1;
using ClinicDesk.Api.Hosting;
using ClinicDesk.Api.Reminders;
using ClinicDesk.Api.Storage;

var builder = WebApplication.CreateBuilder(args);
// Problem #4: the legacy app used DateTime.Now (the web server's clock and zone). The clinic's zone is now explicit
// and time comes from TimeProvider, so "today" and "in the past" mean the same thing on any server.
var clinicZone = TimeZoneInfo.FindSystemTimeZoneById(builder.Configuration["Clinic:TimeZone"] ?? "Europe/London");
TimeProvider time = TimeProvider.System;
if (!builder.Environment.IsProduction() && DateTimeOffset.TryParse(builder.Configuration["Clinic:FixedNow"],
        System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.AssumeUniversal, out var fixedNow))
{
    time = new FixedTimeProvider(fixedNow);
}
builder.Services.AddSingleton(time);
builder.Services.AddSingleton(sp => new ClinicClock(sp.GetRequiredService<TimeProvider>(), clinicZone));
builder.Services.AddSingleton<IClinicStore>(sp =>
    new InMemoryClinicStore(sp.GetRequiredService<ClinicClock>(), builder.Configuration["Storage:DataFile"]));
builder.Services.AddSingleton<ClinicService>();

builder.Services.AddSingleton<ReminderOutbox>();
builder.Services.AddHostedService<ReminderWorker>();
if (builder.Configuration.GetValue<bool>("Sms:Enabled"))
    builder.Services.AddHttpClient<IReminderSender, HttpReminderSender>();
else
    builder.Services.AddSingleton<IReminderSender, LogOnlyReminderSender>();

var app = builder.Build();

// Web API 2 compatibility: unhandled errors on /api answer 500 {"Message":"An error has occurred."}.
app.UseExceptionHandler(errors => errors.Run(ctx =>
    V1Json.Message(StatusCodes.Status500InternalServerError, "An error has occurred.").ExecuteAsync(ctx)));

app.MapClientsV1();
app.MapAppointmentsV1();
app.UseLegacyUi("/");

app.Run();

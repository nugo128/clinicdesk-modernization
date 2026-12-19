// ClinicDesk API on .NET 10. Case study: modernising a SAMPLE legacy app (see /legacy, built for this case study).
using ClinicDesk.Api.Application;
using ClinicDesk.Api.Domain;
using ClinicDesk.Api.Endpoints.V1;
using ClinicDesk.Api.Endpoints.V2;
using ClinicDesk.Api.Hosting;
using ClinicDesk.Api.Reminders;
using ClinicDesk.Api.Storage;

var builder = WebApplication.CreateBuilder(args);

// Problem #7: no secrets in source. Settings come from appsettings*.json (non-secret defaults) and are overridden by
// environment variables (Sms__ApiKey, Storage__DataFile, Clinic__TimeZone, ...) or user-secrets in development.
if (builder.Configuration.GetValue<bool>("Sms:Enabled")
    && (string.IsNullOrWhiteSpace(builder.Configuration["Sms:ApiKey"]) || string.IsNullOrWhiteSpace(builder.Configuration["Sms:GatewayUrl"])))
{
    throw new InvalidOperationException("Sms:Enabled is true but Sms:GatewayUrl or Sms:ApiKey is missing (set Sms__GatewayUrl / Sms__ApiKey).");
}

// Structured logs: JSON lines outside Development, one line per request with method, path, status and duration.
if (!builder.Environment.IsDevelopment())
{
    builder.Logging.ClearProviders();
    builder.Logging.AddJsonConsole(o => o.IncludeScopes = true);
}
builder.Services.AddHttpLogging(o => o.LoggingFields =
    Microsoft.AspNetCore.HttpLogging.HttpLoggingFields.RequestMethod | Microsoft.AspNetCore.HttpLogging.HttpLoggingFields.RequestPath |
    Microsoft.AspNetCore.HttpLogging.HttpLoggingFields.ResponseStatusCode | Microsoft.AspNetCore.HttpLogging.HttpLoggingFields.Duration);
builder.Services.AddProblemDetails();
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.Converters.Add(new System.Text.Json.Serialization.JsonStringEnumConverter(System.Text.Json.JsonNamingPolicy.CamelCase)));
var doctors = builder.Configuration.GetSection("Clinic:Doctors").Get<string[]>() is { Length: > 0 } configured
    ? configured
    : ["Dr. Amara Reyes", "Dr. Jonas Lindqvist", "Dr. Mei Tanaka"];
builder.Services.AddHealthChecks().AddCheck<StoreHealthCheck>("store");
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
var dataFile = builder.Configuration["Storage:DataFile"];
if (!string.IsNullOrWhiteSpace(dataFile)) dataFile = Path.Combine(builder.Environment.ContentRootPath, dataFile);
builder.Services.AddSingleton<IClinicStore>(sp => new InMemoryClinicStore(sp.GetRequiredService<ClinicClock>(), dataFile));
builder.Services.AddSingleton<ClinicService>();

builder.Services.AddSingleton<ReminderOutbox>();
builder.Services.AddHostedService<ReminderWorker>();
if (builder.Configuration.GetValue<bool>("Sms:Enabled"))
    builder.Services.AddHttpClient<IReminderSender, HttpReminderSender>();
else
    builder.Services.AddSingleton<IReminderSender, LogOnlyReminderSender>();

var app = builder.Build();
app.UseHttpLogging();

// Unhandled errors: v2 answers a 500 ProblemDetails; v1 keeps the Web API 2 body {"Message":"An error has occurred."}.
app.UseExceptionHandler(errors => errors.Run(ctx =>
    (ctx.Request.Path.StartsWithSegments("/api/v2")
        ? Results.Problem(statusCode: StatusCodes.Status500InternalServerError, title: "Unexpected error")
        : V1Json.Message(StatusCodes.Status500InternalServerError, "An error has occurred.")).ExecuteAsync(ctx)));

// Cutover (M5): every screen runs on Angular at "/". The untouched legacy UI can still be served at "/legacy/"
// with LegacyUi:Enabled=true (rollback path). The v1 API stays on for old integrations until Features:ApiV1=false.
var apiV1 = app.Configuration.GetValue("Features:ApiV1", true);
if (app.Configuration.GetValue("LegacyUi:Enabled", false) && apiV1) app.UseLegacyUi("/legacy");
app.UseModernUi();   // static files run before routing, so the SPA fallback below never hides a real file
app.UseRouting();

app.MapHealthChecks("/health");
if (apiV1)
{
    app.MapClientsV1();
    app.MapAppointmentsV1();
}
app.MapApiV2(doctors);
app.MapModernUiFallback();

app.Run();

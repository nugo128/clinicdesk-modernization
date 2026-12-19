// ClinicDesk API on .NET 10. Case study: modernising a SAMPLE legacy app (see /legacy, built for this case study).
using ClinicDesk.Api.Data;
using ClinicDesk.Api.Endpoints.V1;
using ClinicDesk.Api.Hosting;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddSingleton(_ => ClinicData.Seeded());

var app = builder.Build();

// Web API 2 compatibility: unhandled errors on /api answer 500 {"Message":"An error has occurred."}.
app.UseExceptionHandler(errors => errors.Run(ctx =>
    V1Json.Message(StatusCodes.Status500InternalServerError, "An error has occurred.").ExecuteAsync(ctx)));

app.MapClientsV1();
app.MapAppointmentsV1();
app.UseLegacyUi("/");

app.Run();

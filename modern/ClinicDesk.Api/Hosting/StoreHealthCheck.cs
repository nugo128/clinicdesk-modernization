using ClinicDesk.Api.Storage;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace ClinicDesk.Api.Hosting;

public sealed class StoreHealthCheck(IClinicStore store) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        var clients = await store.CountClientsAsync(cancellationToken).ConfigureAwait(false);
        return HealthCheckResult.Healthy($"{clients} clients");
    }
}

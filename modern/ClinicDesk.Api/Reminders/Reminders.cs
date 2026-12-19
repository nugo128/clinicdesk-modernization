using System.Globalization;
using System.Net.Http.Json;
using System.Threading.Channels;

namespace ClinicDesk.Api.Reminders;

public sealed record Reminder(int AppointmentId, string Phone, string Doctor, DateTimeOffset Start);

/// <summary>
/// Problem #5: the legacy app called the SMS gateway with <c>.Result</c> inside the request, so a slow gateway
/// blocked a request thread and a failed SMS turned a saved booking into a 500. Now the request only enqueues;
/// a background worker sends, with a timeout, and failures are logged.
/// </summary>
public sealed class ReminderOutbox
{
    private readonly Channel<Reminder> _channel = Channel.CreateBounded<Reminder>(new BoundedChannelOptions(1000)
    {
        FullMode = BoundedChannelFullMode.DropOldest, SingleReader = true
    });

    public bool TryEnqueue(Reminder reminder) => _channel.Writer.TryWrite(reminder);

    public IAsyncEnumerable<Reminder> ReadAllAsync(CancellationToken ct) => _channel.Reader.ReadAllAsync(ct);
}

public interface IReminderSender
{
    Task SendAsync(Reminder reminder, CancellationToken ct);
}

/// <summary>Used when <c>Sms:Enabled</c> is false (default): writes the reminder to the log only.</summary>
public sealed partial class LogOnlyReminderSender(ILogger<LogOnlyReminderSender> log) : IReminderSender
{
    public Task SendAsync(Reminder reminder, CancellationToken ct)
    {
        WouldSend(log, reminder.AppointmentId, reminder.Doctor, reminder.Start);
        return Task.CompletedTask;
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "SMS disabled; reminder for appointment {AppointmentId} with {Doctor} at {Start} not sent")]
    private static partial void WouldSend(ILogger logger, int appointmentId, string doctor, DateTimeOffset start);
}

/// <summary>Posts to the SMS gateway. URL and key come from configuration / environment, never from source.</summary>
public sealed class HttpReminderSender(HttpClient http, IConfiguration config) : IReminderSender
{
    public async Task SendAsync(Reminder reminder, CancellationToken ct)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, config["Sms:GatewayUrl"])
        {
            Content = JsonContent.Create(new
            {
                to = reminder.Phone,
                text = string.Create(CultureInfo.InvariantCulture, $"Reminder: {reminder.Doctor} on {reminder.Start:ddd d MMM HH:mm}")
            })
        };
        request.Headers.Add("X-Api-Key", config["Sms:ApiKey"]);
        using var response = await http.SendAsync(request, ct).ConfigureAwait(false);
        response.EnsureSuccessStatusCode();
    }
}

public sealed partial class ReminderWorker(ReminderOutbox queue, IReminderSender sender, ILogger<ReminderWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var reminder in queue.ReadAllAsync(stoppingToken).ConfigureAwait(false))
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken);
            timeout.CancelAfter(TimeSpan.FromSeconds(10));
            try
            {
                await sender.SendAsync(reminder, timeout.Token).ConfigureAwait(false);
            }
            #pragma warning disable CA1031 // one failed reminder must never stop the worker (or, by default, the whole host)
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
#pragma warning restore CA1031
            {
                SendFailed(log, ex, reminder.AppointmentId);
            }
        }
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Reminder for appointment {AppointmentId} could not be sent")]
    private static partial void SendFailed(ILogger logger, Exception ex, int appointmentId);
}

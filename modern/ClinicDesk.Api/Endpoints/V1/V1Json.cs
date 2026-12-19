using System.Globalization;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace ClinicDesk.Api.Endpoints.V1;

/// <summary>
/// JSON settings that reproduce the legacy Web API 2 output byte for byte:
/// PascalCase names, nulls written, dates as yyyy-MM-ddTHH:mm:ss without offset,
/// and Newtonsoft-like escaping (no \u002B for '+', no \u0027 for apostrophes).
/// </summary>
public static class V1Json
{
    public const string DateFormat = "yyyy-MM-ddTHH:mm:ss";

    public static readonly JsonSerializerOptions Options = Create();

    private static JsonSerializerOptions Create()
    {
        var o = new JsonSerializerOptions
        {
            PropertyNamingPolicy = null,
            PropertyNameCaseInsensitive = true,
            Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
            DefaultIgnoreCondition = JsonIgnoreCondition.Never,
            NumberHandling = JsonNumberHandling.AllowReadingFromString
        };
        o.Converters.Add(new LegacyDateTimeConverter());
        o.Converters.Add(new LegacyNullableDateTimeConverter());
        o.MakeReadOnly(populateMissingResolver: true);
        return o;
    }

    /// <summary>The single error body shape Web API 2 used: {"Message":"..."}.</summary>
    public static IResult Message(int status, string message) =>
        Results.Json(new ErrorBody(message), Options, statusCode: status);

    public sealed record ErrorBody(string Message);

    private sealed class LegacyDateTimeConverter : JsonConverter<DateTime>
    {
        public override DateTime Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
            DateTime.Parse(reader.GetString()!, CultureInfo.InvariantCulture, DateTimeStyles.None);

        public override void Write(Utf8JsonWriter writer, DateTime value, JsonSerializerOptions options) =>
            writer.WriteStringValue(value.ToString(DateFormat, CultureInfo.InvariantCulture));
    }

    // Newtonsoft turned "" into null for DateTime?; keep that for old callers.
    private sealed class LegacyNullableDateTimeConverter : JsonConverter<DateTime?>
    {
        public override bool HandleNull => true;

        public override DateTime? Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
        {
            if (reader.TokenType == JsonTokenType.Null) return null;
            var s = reader.GetString();
            return string.IsNullOrWhiteSpace(s) ? null : DateTime.Parse(s, CultureInfo.InvariantCulture, DateTimeStyles.None);
        }

        public override void Write(Utf8JsonWriter writer, DateTime? value, JsonSerializerOptions options)
        {
            if (value is null) writer.WriteNullValue();
            else writer.WriteStringValue(value.Value.ToString(DateFormat, CultureInfo.InvariantCulture));
        }
    }
}

using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Http;

// A time is UTC ending in Z, as the contract says: without a zone it would be read in the server's zone,
// and Npgsql refuses an offset only when saving (500).
internal static class ContractTime
{
    private const string Read = "yyyy-MM-dd'T'HH:mm:ss.FFFFFFF'Z'";

    // PostgreSQL keeps microseconds: a saved time is answered as it reads back.
    private const string Written = "yyyy-MM-dd'T'HH:mm:ss.FFFFFF'Z'";

    // No core takes a year before 100: JavaScript reads it back from PostgreSQL as another year.
    public static bool TryParse(string? text, out DateTimeOffset time) =>
        DateTimeOffset.TryParseExact(text, Read, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out time) && time.Year >= 100;

    public static string Format(DateTimeOffset time) => time.ToUniversalTime().ToString(Written, CultureInfo.InvariantCulture);
}

internal sealed class ContractTimeConverter : JsonConverter<DateTimeOffset>
{
    public override DateTimeOffset Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        reader.TokenType == JsonTokenType.String && ContractTime.TryParse(reader.GetString(), out var time)
            ? time
            : throw new JsonException();

    public override void Write(Utf8JsonWriter writer, DateTimeOffset value, JsonSerializerOptions options) =>
        writer.WriteStringValue(ContractTime.Format(value));
}

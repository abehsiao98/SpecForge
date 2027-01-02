using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Http;

// A time is UTC ending in Z, as the contract says: without a zone it would be read in the server's zone,
// and Npgsql refuses an offset only when saving (500).
internal static partial class ContractTime
{
    private const string Read = "yyyy-MM-dd'T'HH:mm:ss.FFFFFFF'Z'";

    // PostgreSQL keeps microseconds: a saved time is answered as it reads back.
    private const string Written = "yyyy-MM-dd'T'HH:mm:ss.FFFFFF'Z'";

    // .NET reads 24:00:00 as the next day, and takes a point with no digits after it.
    public static bool TryParse(string? text, out DateTimeOffset time)
    {
        time = default;
        return text is not null && Taken().IsMatch(text)
            && DateTimeOffset.TryParseExact(text, Read, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out time);
    }

    public static string Format(DateTimeOffset time) => time.ToUniversalTime().ToString(Written, CultureInfo.InvariantCulture);

    // As packages/contracts/openapi-ts.config.ts has it. No core takes a year before 100: JavaScript reads it
    // back from PostgreSQL as another year.
    [GeneratedRegex(@"^(?!00)[0-9-]{10}T([01][0-9]|2[0-3]):[0-9]{2}:[0-9]{2}(\.[0-9]{1,7})?Z\z")]
    private static partial Regex Taken();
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

using System.ComponentModel.DataAnnotations;
using System.Diagnostics.CodeAnalysis;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Http;

// Checks a value a request sent against the contract's schema, and reads it as the app takes it: text of one
// line without the spaces around it. An error goes under the field's path (lines[1].name), in the contract's
// own words (x-messages) where it has some. packages/contracts writes the same checks for TypeScript.
internal sealed partial class ContractSchema
{
    // techstack.md: text of up to this length is one line.
    private const int OneLine = 255;

    // What JavaScript's trim() takes off: .NET's own leaves U+FEFF and takes U+0085.
    private static readonly char[] Spaces =
        [.. Enumerable.Range(0, char.MaxValue + 1).Select(code => (char)code).Where(c => c == '\uFEFF' || (char.IsWhiteSpace(c) && c != '\u0085'))];

    // The schema and, for a $ref that may be null, the one its allOf refers to.
    private readonly JsonElement[] _parts;
    private readonly string? _format;
    private readonly bool _nullable;
    private readonly bool _oneLine;
    private readonly HashSet<string>? _values;
    private readonly HashSet<string> _required;
    private readonly int _shortest;
    private readonly int _longest;
    private readonly RegularExpressionAttribute? _pattern;

    // Lazy: a schema may hold itself.
    private readonly Lazy<Dictionary<string, ContractSchema>> _properties;
    private readonly Lazy<ContractSchema?> _items;

    public ContractSchema(JsonElement schema)
    {
        _parts = [.. PartsOf(schema)];
        Type = Find("type")?.GetString();
        _format = Find("format")?.GetString();
        _nullable = _parts.Any(part => part.TryGetProperty("nullable", out var flag) && flag.ValueKind == JsonValueKind.True);
        _values = Find("enum")?.EnumerateArray().Select(TextOf).ToHashSet(StringComparer.Ordinal);
        _required = [.. _parts
            .Where(part => part.TryGetProperty("required", out _))
            .SelectMany(part => part.GetProperty("required").EnumerateArray())
            .Select(name => name.GetString()!)];
        _shortest = CountOf(Type == "array" ? "minItems" : "minLength") ?? 0;
        _longest = CountOf(Type == "array" ? "maxItems" : "maxLength") ?? int.MaxValue;
        _oneLine = _format is null && _longest <= OneLine;
        _pattern = Find("pattern")?.GetString() is { } written ? new RegularExpressionAttribute(written) : null;
        _properties = new(() => _parts
            .Where(part => part.TryGetProperty("properties", out _))
            .SelectMany(part => part.GetProperty("properties").EnumerateObject())
            .ToDictionary(property => property.Name, property => new ContractSchema(property.Value), StringComparer.Ordinal));
        _items = new(() => Find("items") is { } items ? new ContractSchema(items) : null);
    }

    public string? Type { get; }

    public ContractSchema? Items => _items.Value;

    // A JSON value as a query writes it.
    public static string TextOf(JsonElement value) =>
        value.ValueKind == JsonValueKind.String ? value.GetString()! : value.GetRawText();

    public void RefuseMissing(string path, Dictionary<string, string[]> errors) => Refuse(path, errors, "required", ProblemTexts.Missing);

    public void RefuseType(string path, Dictionary<string, string[]> errors) => Refuse(path, errors, "type", ProblemTexts.Invalid);

    // The value as the app takes it; what it returns means nothing once there is an error.
    public JsonNode? Read(JsonElement value, string path, Dictionary<string, string[]> errors)
    {
        if (value.ValueKind == JsonValueKind.Null && _nullable)
        {
            return null;
        }

        return (Type, value.ValueKind) switch
        {
            ("object", JsonValueKind.Object) => ReadObject(value, path, errors),
            ("array", JsonValueKind.Array) => ReadArray(value, path, errors),
            ("string", JsonValueKind.String) => ReadText(value, path, errors),
            ("integer" or "number", JsonValueKind.Number) => ReadNumber(value, path, errors),
            ("boolean", JsonValueKind.True or JsonValueKind.False) => JsonValue.Create(value),
            _ => Refused(path, errors, "type"),
        };
    }

    private static IEnumerable<JsonElement> PartsOf(JsonElement schema)
    {
        var node = Contract.Resolve(schema);
        return node.TryGetProperty("allOf", out var all) ? all.EnumerateArray().SelectMany(PartsOf).Prepend(node) : [node];
    }

    // STJ throws on half of a surrogate pair.
    private static bool TryText(JsonElement value, [NotNullWhen(true)] out string? text)
    {
        try
        {
            text = value.GetString();
            return text is not null;
        }
        catch (InvalidOperationException)
        {
            text = null;
            return false;
        }
    }

    // A decimal reads 2.5e-42 as 0: the nearest number that is not 0 stands for it.
    private static bool TryNumber(JsonElement value, out decimal number)
    {
        var isNumber = value.TryGetDecimal(out number);
        if (isNumber && number == 0 && value.GetDouble() is not 0 and var exact)
        {
            number = exact > 0 ? 1e-28m : -1e-28m;
        }

        return isNumber;
    }

    private JsonObject ReadObject(JsonElement value, string path, Dictionary<string, string[]> errors)
    {
        var read = new JsonObject();
        foreach (var field in value.EnumerateObject())
        {
            var at = path.Length == 0 ? field.Name : $"{path}.{field.Name}";
            if (_properties.Value.TryGetValue(field.Name, out var schema))
            {
                read[field.Name] = schema.Read(field.Value, at, errors);
            }
            else
            {
                errors[at] = [ProblemTexts.Unlisted];
            }
        }

        foreach (var name in _required.Where(name => !read.ContainsKey(name) && _properties.Value.ContainsKey(name)))
        {
            _properties.Value[name].RefuseMissing(path.Length == 0 ? name : $"{path}.{name}", errors);
        }

        return read;
    }

    private JsonNode? ReadArray(JsonElement value, string path, Dictionary<string, string[]> errors)
    {
        var count = value.GetArrayLength();
        if (count < _shortest || count > _longest)
        {
            return Refused(path, errors, count < _shortest ? "minItems" : "maxItems");
        }

        return new JsonArray([.. value.EnumerateArray().Select((item, index) =>
            Items is null ? JsonValue.Create(item) : Items.Read(item, string.Create(CultureInfo.InvariantCulture, $"{path}[{index}]"), errors))]);
    }

    private JsonNode? ReadText(JsonElement value, string path, Dictionary<string, string[]> errors)
    {
        // PostgreSQL stores neither.
        if (!TryText(value, out var text) || text.Contains('\0', StringComparison.Ordinal))
        {
            errors[path] = [ProblemTexts.Unstorable];
            return null;
        }

        if (_values is not null)
        {
            return _values.Contains(text) ? JsonValue.Create(text) : Refused(path, errors, "type");
        }

        bool? isFormat = _format switch
        {
            "uuid" => UuidText().IsMatch(text),
            "date" => DateOnly.TryParseExact(text, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _),
            "date-time" => ContractTime.TryParse(text, out _),
            _ => null,
        };
        if (isFormat is { } right)
        {
            return right ? JsonValue.Create(text) : Refused(path, errors, "type");
        }

        text = _oneLine ? text.Trim(Spaces) : text;

        // As the contract and PostgreSQL count: an emoji is one.
        var length = text.EnumerateRunes().Count();
        if (length < _shortest || length > _longest)
        {
            return Refused(path, errors, length < _shortest ? "minLength" : "maxLength");
        }

        // The attribute holds the whole text to the pattern, within a time limit.
        return _pattern is null || _pattern.IsValid(text) ? JsonValue.Create(text) : Refused(path, errors, "pattern");
    }

    private JsonNode? ReadNumber(JsonElement value, string path, Dictionary<string, string[]> errors)
    {
        var whole = Type == "integer";
        // Past what a decimal holds: past any limit on that side.
        if (value.ValueKind == JsonValueKind.Number && !value.TryGetDecimal(out _))
        {
            return Refused(path, errors, value.GetRawText()[0] == '-' ? "minimum" : "maximum");
        }

        if (!TryNumber(value, out var number) || (whole && decimal.Truncate(number) != number))
        {
            return Refused(path, errors, "type");
        }

        // OpenAPI 3.0 writes exclusiveMinimum and exclusiveMaximum as true or false.
        var (lowest, highest) = (Type, _format) switch
        {
            ("integer", "int64") => (long.MinValue, long.MaxValue),
            ("integer", _) => (int.MinValue, int.MaxValue),
            _ => (decimal.MinValue, decimal.MaxValue),
        };
        var minimum = NumberOf("minimum") ?? lowest;
        var maximum = NumberOf("maximum") ?? highest;
        if (number < minimum || number < lowest || (number == minimum && Find("exclusiveMinimum")?.ValueKind == JsonValueKind.True))
        {
            return Refused(path, errors, "minimum");
        }

        if (number > maximum || number > highest || (number == maximum && Find("exclusiveMaximum")?.ValueKind == JsonValueKind.True))
        {
            return Refused(path, errors, "maximum");
        }

        // 1.0 is a whole number, which STJ does not read as one.
        return whole ? JsonValue.Create((long)number) : JsonValue.Create(value);
    }

    private JsonNode? Refused(string path, Dictionary<string, string[]> errors, string limit)
    {
        Refuse(path, errors, limit, TextFor(limit));
        return null;
    }

    // packages/shared/refusal-text.ts has the same words.
    private string TextFor(string limit)
    {
        var value = Find(limit)?.GetRawText();
        return limit switch
        {
            "minLength" when _shortest <= 1 => ProblemTexts.Missing,
            "minLength" => $"至少要 {value} 個字。",
            "maxLength" => $"最多 {value} 個字。",
            "minItems" => $"至少要 {value} 項。",
            "maxItems" => $"最多 {value} 項。",
            "minimum" when value is not null => $"{(Find("exclusiveMinimum")?.ValueKind == JsonValueKind.True ? "要大於" : "不能小於")} {value}。",
            "maximum" when value is not null => $"{(Find("exclusiveMaximum")?.ValueKind == JsonValueKind.True ? "要小於" : "不能大於")} {value}。",
            _ => ProblemTexts.Invalid,
        };
    }

    private void Refuse(string path, Dictionary<string, string[]> errors, string limit, string otherwise) =>
        errors[path] = [Find("x-messages") is { } messages && messages.TryGetProperty(limit, out var message) ? message.GetString()! : otherwise];

    private JsonElement? Find(string keyword)
    {
        foreach (var part in _parts)
        {
            if (part.TryGetProperty(keyword, out var value))
            {
                return value;
            }
        }

        return null;
    }

    private int? CountOf(string keyword) => Find(keyword)?.GetInt32();

    private decimal? NumberOf(string keyword) => Find(keyword)?.GetDecimal();

    // The uuids Zod takes: a version and a variant that RFC 9562 has, all zeros, or all ones.
    [GeneratedRegex(@"^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)\z")]
    private static partial Regex UuidText();
}

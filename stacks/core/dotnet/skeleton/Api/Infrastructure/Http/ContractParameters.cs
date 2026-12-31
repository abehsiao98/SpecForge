using System.Collections.Concurrent;
using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Reflection;
using System.Text.Json;
using System.Text.RegularExpressions;
using {{PROJECT_NAMESPACE}}.Domain.Exceptions;
using {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.Extensions.Primitives;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Http;

// Minimal API reads a route or query value with the type's TryParse: an enum by its C# name or any number,
// a time without a zone in the server's zone, a uuid in five spellings, several values joined by commas.
// Checked here against the contract first (type, format, bounds, length, pattern, enum values), with the
// parameter's name as the field; a value left out gets the contract's default.
public sealed partial class ContractParameters(RequestDelegate next)
{
    private static readonly ConcurrentDictionary<(RouteEndpoint Endpoint, string Method), Parameter[]> Found = new();

    public async Task InvokeAsync(HttpContext context)
    {
        ArgumentNullException.ThrowIfNull(context);
        if (context.GetEndpoint() is RouteEndpoint endpoint)
        {
            var parameters = Found.GetOrAdd((endpoint, context.Request.Method), Find);
            Check(context, parameters);
            Rewrite(context, parameters);
        }

        await next(context);
    }

    // An endpoint the contract does not have is let through: EndpointContractTests names it.
    private static Parameter[] Find((RouteEndpoint Endpoint, string Method) key)
    {
        var enums = EnumsOf(key.Endpoint);
        return Contract.ParametersOf(key.Method, key.Endpoint.RoutePattern) is { } parameters
            ? [.. parameters.Select(parameter => Describe(parameter, enums.GetValueOrDefault(parameter.Name)))]
            : [];
    }

    // The handler's enum parameters, which minimal API reads by their C# names.
    private static Dictionary<string, Type> EnumsOf(RouteEndpoint endpoint)
    {
        var enums = new Dictionary<string, Type>(StringComparer.Ordinal);
        foreach (var parameter in endpoint.Metadata.GetMetadata<MethodInfo>()?.GetParameters() ?? [])
        {
            var type = parameter.ParameterType.IsArray ? parameter.ParameterType.GetElementType()! : parameter.ParameterType;
            type = Nullable.GetUnderlyingType(type) ?? type;
            if (type.IsEnum)
            {
                var attributes = parameter.GetCustomAttributes(true);
                var name = attributes.OfType<IFromRouteMetadata>().FirstOrDefault()?.Name
                    ?? attributes.OfType<IFromQueryMetadata>().FirstOrDefault()?.Name
                    ?? parameter.Name!;
                enums[name] = type;
            }
        }

        return enums;
    }

    private static Parameter Describe(ContractParameter parameter, Type? enumType)
    {
        var schema = parameter.Schema;
        var many = StringOf(schema, "type") == "array";
        return new Parameter(
            parameter.Name,
            parameter.InPath,
            parameter.Required,
            schema.TryGetProperty("default", out var fallback) ? ValuesOf(fallback) : default(StringValues?),
            many ? Math.Max(1, CountOf(schema, "minItems") ?? 1) : 1,
            many ? CountOf(schema, "maxItems") ?? int.MaxValue : 1,
            ValueCheck(many ? Contract.Resolve(schema.GetProperty("items")) : schema),
            enumType);
    }

    private static Func<string, bool> ValueCheck(JsonElement schema)
    {
        if (schema.TryGetProperty("enum", out var values))
        {
            var allowed = values.EnumerateArray().Select(TextOf).ToHashSet(StringComparer.Ordinal);
            return allowed.Contains;
        }

        return (StringOf(schema, "type"), StringOf(schema, "format")) switch
        {
            ("integer", "int64") => NumberCheck(schema, IntegerText(), long.MinValue, long.MaxValue),
            ("integer", _) => NumberCheck(schema, IntegerText(), int.MinValue, int.MaxValue),
            ("number", _) => NumberCheck(schema, NumberText(), decimal.MinValue, decimal.MaxValue),
            ("boolean", _) => static text => text is "true" or "false",
            ("string", "uuid") => static text => Guid.TryParseExact(text, "D", out _),
            ("string", "date") => static text =>
                DateOnly.TryParseExact(text, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _),
            ("string", "date-time") => static text => ContractTime.TryParse(text, out _),
            ("string", _) => TextCheck(schema),
            _ => static _ => true,
        };
    }

    // OpenAPI 3.0 writes exclusiveMinimum and exclusiveMaximum as true or false.
    private static Func<string, bool> NumberCheck(JsonElement schema, Regex written, decimal lowest, decimal highest)
    {
        var minimum = NumberOf(schema, "minimum") ?? lowest;
        var maximum = NumberOf(schema, "maximum") ?? highest;
        var aboveMinimum = schema.TryGetProperty("exclusiveMinimum", out var low) && low.ValueKind == JsonValueKind.True;
        var belowMaximum = schema.TryGetProperty("exclusiveMaximum", out var high) && high.ValueKind == JsonValueKind.True;
        return text =>
            written.IsMatch(text)
            && decimal.TryParse(text, NumberStyles.AllowLeadingSign | NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var number)
            && number >= lowest
            && number <= highest
            && (aboveMinimum ? number > minimum : number >= minimum)
            && (belowMaximum ? number < maximum : number <= maximum);
    }

    // As a body's text is checked: the pattern matches the whole value, within a time limit.
    private static Func<string, bool> TextCheck(JsonElement schema)
    {
        var shortest = CountOf(schema, "minLength") ?? 0;
        var longest = CountOf(schema, "maxLength") ?? int.MaxValue;
        var pattern = StringOf(schema, "pattern") is { } written ? new RegularExpressionAttribute(written) : null;
        return text => text.Length >= shortest && text.Length <= longest && (pattern is null || pattern.IsValid(text));
    }

    private static void Check(HttpContext context, Parameter[] parameters)
    {
        var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
        foreach (var parameter in parameters)
        {
            if (ErrorOf(parameter, ValuesFor(context, parameter)) is { } error)
            {
                errors[parameter.Name] = [error];
            }
        }

        if (errors.Count > 0)
        {
            throw new AppValidationException(errors);
        }
    }

    // What the request gives, or else the contract's default; empty without either.
    private static StringValues ValuesFor(HttpContext context, Parameter parameter) =>
        GivenIn(context, parameter) is { Count: > 0 } given ? given : parameter.Default ?? default;

    private static StringValues GivenIn(HttpContext context, Parameter parameter) =>
        parameter.InPath
            ? new StringValues(context.Request.RouteValues[parameter.Name]?.ToString())
            : context.Request.Query[parameter.Name];

    private static string? ErrorOf(Parameter parameter, StringValues values)
    {
        if (values.Count == 0)
        {
            return parameter.Required ? ProblemTexts.Missing : null;
        }

        var accepted = values.Count >= parameter.Fewest
            && values.Count <= parameter.Most
            && values.All(text => text is not null && parameter.Accepts(text));
        return accepted ? null : ProblemTexts.Invalid;
    }

    // Writes into the request what minimal API then reads: an enum's C# name, and the contract's defaults.
    private static void Rewrite(HttpContext context, Parameter[] parameters)
    {
        Dictionary<string, StringValues>? query = null;
        foreach (var parameter in parameters)
        {
            var values = ValuesFor(context, parameter);
            if (values.Count == 0 || (parameter.EnumType is null && GivenIn(context, parameter).Count > 0))
            {
                continue;
            }

            var read = parameter.EnumType is { } type ? NamesOf(type, values) : values;
            if (parameter.InPath)
            {
                context.Request.RouteValues[parameter.Name] = read.ToString();
            }
            else
            {
                (query ??= context.Request.Query.ToDictionary(StringComparer.OrdinalIgnoreCase))[parameter.Name] = read;
            }
        }

        if (query is not null)
        {
            context.Request.Query = new QueryCollection(query);
        }
    }

    private static StringValues NamesOf(Type type, StringValues values) =>
        new([.. values.Select(text => ContractEnums.TryParse(type, text, out var value) ? value.ToString() : text)]);

    private static string? StringOf(JsonElement schema, string keyword) =>
        schema.TryGetProperty(keyword, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    private static int? CountOf(JsonElement schema, string keyword) =>
        schema.TryGetProperty(keyword, out var value) && value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out var count)
            ? count
            : null;

    private static decimal? NumberOf(JsonElement schema, string keyword) =>
        schema.TryGetProperty(keyword, out var value) && value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out var number)
            ? number
            : null;

    // A JSON value as a query writes it.
    private static string TextOf(JsonElement value) =>
        value.ValueKind == JsonValueKind.String ? value.GetString()! : value.GetRawText();

    private static StringValues ValuesOf(JsonElement value) =>
        value.ValueKind == JsonValueKind.Array
            ? new StringValues([.. value.EnumerateArray().Select(TextOf)])
            : new StringValues(TextOf(value));

    // \z, not $: .NET's $ also matches before a final line break.
    [GeneratedRegex(@"^-?(0|[1-9][0-9]*)\z")]
    private static partial Regex IntegerText();

    [GeneratedRegex(@"^-?(0|[1-9][0-9]*)(\.[0-9]+)?\z")]
    private static partial Regex NumberText();

    private sealed record Parameter(
        string Name,
        bool InPath,
        bool Required,
        StringValues? Default,
        int Fewest,
        int Most,
        Func<string, bool> Accepts,
        Type? EnumType);
}

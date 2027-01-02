using System.Collections.Concurrent;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using {{PROJECT_NAMESPACE}}.Domain.Exceptions;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.Extensions.Primitives;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Http;

// Holds each request to the contract before minimal API reads it, which is looser: it drops a field it does not
// know, reads an enum by its C# name or any number, a time without a zone in the server's zone, a uuid in five
// spellings. Every error is named at once; what the handler gets is the value as ContractSchema reads it, and
// the contract's default for a parameter left out.
internal sealed partial class ContractRequests(RequestDelegate next)
{
    // More than anyone reads, and an answer larger than the request.
    private const int MostErrors = 100;

    private static readonly ConcurrentDictionary<(RouteEndpoint Endpoint, string Method), Operation> Found = new();

    public async Task InvokeAsync(HttpContext context)
    {
        if (context.GetEndpoint() is RouteEndpoint endpoint)
        {
            var (parameters, body) = Found.GetOrAdd((endpoint, context.Request.Method), Find);
            var errors = new Dictionary<string, string[]>(StringComparer.Ordinal);
            ReadParameters(context, parameters, errors);
            ThrowIfAny(errors);

            // Minimal API itself answers a missing body, or one that is not JSON.
            if (body is not null && context.Request.HasJsonContentType() && context.Request.ContentLength != 0)
            {
                await ReadBodyAsync(context, body, errors);
                ThrowIfAny(errors);
            }
        }

        await next(context);
    }

    private static void ThrowIfAny(Dictionary<string, string[]> errors)
    {
        if (errors.Count > 0)
        {
            throw new AppValidationException(errors.Take(MostErrors).ToDictionary(StringComparer.Ordinal));
        }
    }

    // An endpoint the contract does not have is let through: EndpointContractTests names it.
    private static Operation Find((RouteEndpoint Endpoint, string Method) key)
    {
        var pattern = key.Endpoint.RoutePattern;
        var enums = EnumsOf(key.Endpoint);
        return new(
            [.. (Contract.ParametersOf(key.Method, pattern) ?? []).Select(parameter => new Parameter(
                parameter.Name,
                parameter.InPath,
                parameter.Required,
                parameter.Schema.TryGetProperty("default", out var value) ? ValuesOf(value) : default,
                new ContractSchema(parameter.Schema),
                enums.GetValueOrDefault(parameter.Name)))],
            Contract.BodyOf(key.Method, pattern) is { } schema ? new ContractSchema(schema) : null);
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

    private static async Task ReadBodyAsync(HttpContext context, ContractSchema schema, Dictionary<string, string[]> errors)
    {
        var request = context.Request;
        JsonNode? read;

        // STJ throws InvalidOperationException on a field name that is not text, such as half of a surrogate pair.
        try
        {
            using var document = await JsonDocument.ParseAsync(request.Body, cancellationToken: context.RequestAborted);
            read = schema.Read(document.RootElement, "", errors);
            request.Body = new MemoryStream(JsonSerializer.SerializeToUtf8Bytes(read));
        }
        catch (Exception exception) when (exception is JsonException or InvalidOperationException)
        {
            throw new BadHttpRequestException("The body is not JSON.", exception);
        }

        // The body as a whole, such as a list where the contract has an object: no field to name.
        if (errors.ContainsKey(""))
        {
            throw new BadHttpRequestException("The body is not what the contract takes.");
        }

        request.ContentLength = request.Body.Length;
        // JSON is UTF-8, whatever the caller calls it: minimal API would look the name up, and some it refuses.
        request.ContentType = "application/json";
    }

    private static void ReadParameters(HttpContext context, IReadOnlyList<Parameter> parameters, Dictionary<string, string[]> errors)
    {
        var query = new Dictionary<string, StringValues>(context.Request.Query, StringComparer.OrdinalIgnoreCase);
        foreach (var parameter in parameters)
        {
            var given = parameter.InPath
                ? new StringValues(context.Request.RouteValues[parameter.Name]?.ToString())
                : context.Request.Query[parameter.Name];
            if ((given.Count > 0 ? given : parameter.Default) is not { Count: > 0 } values)
            {
                if (parameter.Required)
                {
                    parameter.Schema.RefuseMissing(parameter.Name, errors);
                }

                continue;
            }

            var read = ReadValues(parameter, values, errors);
            if (parameter.InPath)
            {
                context.Request.RouteValues[parameter.Name] = read.ToString();
            }
            else
            {
                query[parameter.Name] = read;
            }
        }

        context.Request.Query = new QueryCollection(query);
    }

    // What minimal API then reads: an enum's C# name, and any other value as the schema reads it.
    private static StringValues ReadValues(Parameter parameter, StringValues values, Dictionary<string, string[]> errors)
    {
        var schema = parameter.Schema;
        if (schema is { Type: "array", Items: { } items })
        {
            var list = JsonSerializer.SerializeToElement(values.Select(text => ValueOf(items, text ?? "")));
            return schema.Read(list, parameter.Name, errors) is JsonArray read ? new([.. read.Select(item => TextOf(item, parameter.EnumType))]) : values;
        }

        if (values.Count > 1)
        {
            schema.RefuseType(parameter.Name, errors);
            return values;
        }

        return TextOf(schema.Read(ValueOf(schema, values.ToString()), parameter.Name, errors), parameter.EnumType);
    }

    // The number, boolean or text the contract says a parameter's text is.
    private static JsonElement ValueOf(ContractSchema schema, string text) =>
        (schema.Type is "integer" or "number" && NumberText().IsMatch(text)) || (schema.Type == "boolean" && text is "true" or "false")
            ? JsonElement.Parse(text)
            : JsonSerializer.SerializeToElement(text);

    private static string? TextOf(JsonNode? value, Type? enumType)
    {
        var text = value?.GetValueKind() == JsonValueKind.String ? value.GetValue<string>() : value?.ToJsonString();
        return enumType is not null && ContractEnums.TryParse(enumType, text, out var name) ? name.ToString() : text;
    }

    private static StringValues ValuesOf(JsonElement value) =>
        value.ValueKind == JsonValueKind.Array
            ? new StringValues([.. value.EnumerateArray().Select(ContractSchema.TextOf)])
            : new StringValues(ContractSchema.TextOf(value));

    // \z, not $: .NET's $ also matches before a final line break.
    [GeneratedRegex(@"^-?(0|[1-9][0-9]*)(\.[0-9]+)?\z")]
    private static partial Regex NumberText();

    private sealed record Operation(IReadOnlyList<Parameter> Parameters, ContractSchema? Body);

    private sealed record Parameter(string Name, bool InPath, bool Required, StringValues Default, ContractSchema Schema, Type? EnumType);
}

using System.Text.Json;
using Microsoft.AspNetCore.Routing.Patterns;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Http;

// The contract as Api.csproj bundles it into one file and embeds it when it builds.
internal static class Contract
{
    private static readonly Lazy<JsonElement> Root = new(Load);

    // The operation the contract writes for the method and route, followed to its node; null when it has none.
    public static JsonElement? OperationOf(string method, RoutePattern pattern) => Find(method, pattern)?.Operation;

    // Whether the contract opens the operation to everyone: security: [] on the operation itself.
    public static bool IsPublic(string method, RoutePattern pattern) =>
        OperationOf(method, pattern) is { } operation
        && operation.TryGetProperty("security", out var security)
        && security.GetArrayLength() == 0;

    // The route and query parameters of the operation, path-level ones included; null when the contract
    // has no such operation.
    public static IReadOnlyList<ContractParameter>? ParametersOf(string method, RoutePattern pattern)
    {
        if (Find(method, pattern) is not { } found)
        {
            return null;
        }

        // An operation's parameter replaces the path's of the same name and place.
        var parameters = new Dictionary<(string In, string Name), ContractParameter>();
        JsonElement[] owners = [found.Path, found.Operation];
        foreach (var owner in owners)
        {
            if (!owner.TryGetProperty("parameters", out var list))
            {
                continue;
            }

            foreach (var entry in list.EnumerateArray())
            {
                var parameter = Resolve(entry);
                var place = parameter.GetProperty("in").GetString();
                if (place is not ("path" or "query"))
                {
                    continue;
                }

                var name = parameter.GetProperty("name").GetString()!;
                var required = place == "path"
                    || (parameter.TryGetProperty("required", out var flag) && flag.ValueKind == JsonValueKind.True);
                parameters[(place, name)] = new ContractParameter(name, place == "path", required, Resolve(parameter.GetProperty("schema")));
            }
        }

        return [.. parameters.Values];
    }

    // The JSON schema of the operation's body; null when it has none.
    public static JsonElement? BodyOf(string method, RoutePattern pattern) =>
        OperationOf(method, pattern) is { } operation
        && operation.TryGetProperty("requestBody", out var body)
        && Resolve(body).TryGetProperty("content", out var content)
        && content.TryGetProperty("application/json", out var media)
        && media.TryGetProperty("schema", out var schema)
            ? schema
            : null;

    // Follows a $ref, which in the bundled file is always to a node of the same file.
    public static JsonElement Resolve(JsonElement node)
    {
        while (node.ValueKind == JsonValueKind.Object && node.TryGetProperty("$ref", out var reference))
        {
            node = reference.GetString() is ['#', '/', .. var pointer]
                ? pointer.Split('/').Aggregate(Root.Value, static (at, key) => at.GetProperty(Unescape(key)))
                : throw new InvalidOperationException($"The bundled contract has a $ref to another file: {reference}");
        }

        return node;
    }

    private static (JsonElement Path, JsonElement Operation)? Find(string method, RoutePattern pattern)
    {
        if (!Root.Value.GetProperty("paths").TryGetProperty(PathOf(pattern), out var found))
        {
            return null;
        }

        var path = Resolve(found);
        var operation = path.EnumerateObject()
            .FirstOrDefault(property => string.Equals(property.Name, method, StringComparison.OrdinalIgnoreCase));
        return operation.Value.ValueKind == JsonValueKind.Object ? (path, Resolve(operation.Value)) : null;
    }

    private static string Unescape(string key) =>
        key.Replace("~1", "/", StringComparison.Ordinal).Replace("~0", "~", StringComparison.Ordinal);

    // The route /items/{id:guid} is the contract's /items/{id}.
    private static string PathOf(RoutePattern pattern) =>
        "/" + string.Join('/', pattern.PathSegments.Select(static segment => string.Concat(segment.Parts.Select(static part => part switch
        {
            RoutePatternParameterPart parameter => $"{{{parameter.Name}}}",
            RoutePatternLiteralPart literal => literal.Content,
            RoutePatternSeparatorPart separator => separator.Content,
            _ => "",
        }))));

    private static JsonElement Load()
    {
        using var stream = typeof(Contract).Assembly.GetManifestResourceStream("contract.json")
            ?? throw new InvalidOperationException("contract.json is not embedded: Api.csproj bundles the contract when it builds.");
        using var document = JsonDocument.Parse(stream);
        return document.RootElement.Clone();
    }
}

// The schema is followed to its node; a $ref inside it is not.
internal sealed record ContractParameter(string Name, bool InPath, bool Required, JsonElement Schema);

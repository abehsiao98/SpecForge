using System.Globalization;
using System.Reflection;
using System.Text.Json;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.Http;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.Routing.Patterns;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.ArchitectureTests;

// The compiler holds a TypedResults return to the endpoint's declared type; this holds that type to the
// contract's operation, and the route and query values the handler takes to the operation's parameters.
public sealed class EndpointContractTests
{
    private const string Components = "#/components/schemas/";

    private static readonly string? ContractNamespace = typeof(Generated.Health).Namespace;

    [Fact]
    public void EndpointsReadAndAnswerContractTypes() => AssertNone(AnswerProblems);

    [Fact]
    public void EndpointsTakeTheContractsParameters() => AssertNone(ParameterProblems);

    [Fact]
    public void EndpointsAskForTheContractsLogin() => AssertNone(LoginProblems);

    private static void AssertNone(Func<RouteEndpoint, IEnumerable<string>> problemsOf)
    {
        using var factory = new EndpointFactory();
        var problems = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .SelectMany(problemsOf)
            .ToList();
        Assert.True(problems.Count == 0, string.Join(Environment.NewLine, problems));
    }

    // ASP.NET Core lets everyone in where anything on the endpoint does, whatever else it asks for.
    private static IEnumerable<string> LoginProblems(RouteEndpoint endpoint)
    {
        var where = endpoint.DisplayName ?? endpoint.RoutePattern.RawText;
        var methods = endpoint.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods ?? [];
        var isPublic = methods.Count > 0 && methods.All(method => Contract.IsPublic(method, endpoint.RoutePattern));
        if (endpoint.Metadata.GetMetadata<IAllowAnonymous>() is not null)
        {
            return isPublic ? [] : [$"{where} lets everyone in: take out AllowAnonymous, or write security: [] for it in the contract"];
        }

        return endpoint.Metadata.GetMetadata<IAuthorizeData>() is null ? [$"{where} asks for no login: map it on what MapWithLogin() returns"] : [];
    }

    private static IEnumerable<string> AnswerProblems(RouteEndpoint endpoint)
    {
        var name = endpoint.DisplayName ?? endpoint.RoutePattern.RawText;

        // Metadata added by hand, such as .Produces<T>(), says nothing of what the handler returns.
        foreach (var problem in ReturnProblems(name, endpoint.Metadata.GetMetadata<MethodInfo>()?.ReturnType))
        {
            yield return problem;
        }

        var answers = endpoint.Metadata.OfType<IProducesResponseTypeMetadata>()
            .Where(answer => answer.StatusCode is >= 200 and < 300)
            .ToList();
        if (answers.Count == 0)
        {
            yield return $"{name} declares no answer: make its return type a TypedResults type such as Ok<T>";
        }

        // An endpoint the contract does not have is reported with its parameters.
        var body = endpoint.Metadata.GetMetadata<IAcceptsMetadata>()?.RequestType;
        foreach (var method in endpoint.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods ?? [])
        {
            if (Contract.OperationOf(method, endpoint.RoutePattern) is not { } operation)
            {
                continue;
            }

            var where = $"{method} {endpoint.RoutePattern.RawText}";
            foreach (var problem in BodyProblems(where, body, operation).Concat(answers.SelectMany(answer => StatusProblems(where, answer, operation))))
            {
                yield return problem;
            }
        }
    }

    // Every result the handler can return declares its answer, as each TypedResults type does.
    private static IEnumerable<string> ReturnProblems(string? name, Type? returned)
    {
        if (returned is null)
        {
            return [];
        }

        if (returned.IsGenericType && (returned.GetGenericTypeDefinition() == typeof(Task<>) || returned.GetGenericTypeDefinition() == typeof(ValueTask<>)))
        {
            returned = returned.GetGenericArguments()[0];
        }

        if (returned == typeof(void) || returned == typeof(Task) || returned == typeof(ValueTask))
        {
            return [$"{name} returns nothing: return a TypedResults type such as NoContent or Ok<T>"];
        }

        // Minimal API answers anything else as 200 with it, which is held to the contract with the other answers.
        if (!typeof(IResult).IsAssignableFrom(returned))
        {
            return [];
        }

        // Results<A, B> answers as A or as B.
        var results = returned.IsGenericType && returned.GetGenericArguments().All(typeof(IResult).IsAssignableFrom)
            ? returned.GetGenericArguments()
            : [returned];
        return results.SelectMany(result => ResultProblems(name, result));
    }

    private static IEnumerable<string> ResultProblems(string? name, Type result)
    {
        if (result.IsAbstract || !typeof(IEndpointMetadataProvider).IsAssignableFrom(result))
        {
            return [$"{name} returns {NameOf(result)}, which does not declare its answer: return a TypedResults type such as Ok<T>"];
        }

        // A success is held to the operation's own schema; the body of any other answer, such as an error's, is still a contract type.
        return result.IsGenericType && result.GetGenericArguments() is [var value] && !IsContract(value)
            ? [$"{name} returns {NameOf(result)}: {NameOf(value)} is not a contract type"]
            : [];
    }

    // The body the handler reads is the operation's. A body other than JSON, such as a file, is not checked.
    private static IEnumerable<string> BodyProblems(string where, Type? body, JsonElement operation)
    {
        if (!operation.TryGetProperty("requestBody", out var requestBody))
        {
            return body is null ? [] : [$"{where} reads a {NameOf(body)}, but the contract's operation has no body"];
        }

        if (JsonSchemaOf(requestBody) is not { } schema)
        {
            return [];
        }

        return body is null
            ? [$"{where} does not take the contract's body, {Named(schema)}: take it as a parameter of the handler"]
            : Matches(body, schema) ? [] : [$"{where} reads a {NameOf(body)}: the contract's body is {Named(schema)}"];
    }

    // A success is one the contract writes for the operation, with the contract's body.
    private static IEnumerable<string> StatusProblems(string where, IProducesResponseTypeMetadata answer, JsonElement operation)
    {
        var status = answer.StatusCode.ToString(CultureInfo.InvariantCulture);
        if (!operation.TryGetProperty("responses", out var responses) || !responses.TryGetProperty(status, out var response))
        {
            return [$"{where} answers {status}, which the contract does not write for it"];
        }

        var sent = answer.Type is { } type && type != typeof(void) ? type : null;
        return (sent, JsonSchemaOf(response)) switch
        {
            (null, { } schema) => [$"{where} answers {status} without a body: the contract's is {Named(schema)}"],
            ({ } given, null) when !Contract.Resolve(response).TryGetProperty("content", out _) =>
                [$"{where} answers {status} with a {NameOf(given)}, but the contract's {status} has no body"],
            ({ } given, { } schema) when !Matches(given, schema) => [$"{where} answers {status} with a {NameOf(given)}: the contract's is {Named(schema)}"],
            _ => [],
        };
    }

    // The JSON schema of a request body or a response, its $ref kept; null when it has none.
    private static JsonElement? JsonSchemaOf(JsonElement holder) =>
        Contract.Resolve(holder).TryGetProperty("content", out var content)
        && content.TryGetProperty("application/json", out var media)
        && media.TryGetProperty("schema", out var schema)
            ? schema
            : null;

    // The contract names each JSON body in components/schemas, and NSwag names its type after it.
    private static bool Matches(Type type, JsonElement schema) =>
        ComponentOf(schema) is { } component
        && IsContract(type)
        && string.Equals(Plain(type.Name), Plain(component), StringComparison.OrdinalIgnoreCase);

    private static string Named(JsonElement schema) => ComponentOf(schema) ?? "a schema not named in components/schemas";

    private static string? ComponentOf(JsonElement schema) =>
        schema.TryGetProperty("$ref", out var reference) && reference.GetString() is { } text && text.StartsWith(Components, StringComparison.Ordinal)
            ? text[Components.Length..]
            : null;

    private static string Plain(string name) => string.Concat(name.Where(char.IsLetterOrDigit));

    private static bool IsContract(Type type) => type.Namespace == ContractNamespace;

    private static IEnumerable<string> ParameterProblems(RouteEndpoint endpoint)
    {
        var path = endpoint.RoutePattern.RawText;
        var methods = endpoint.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods ?? [];
        if (methods.Count == 0)
        {
            yield return $"{path} answers every method: map it with MapGet, MapPost, MapPut or MapDelete";
            yield break;
        }

        foreach (var part in endpoint.RoutePattern.Parameters.Where(part => part.ParameterPolicies.Count > 0 || part.IsOptional || part.Default is not null || part.IsCatchAll))
        {
            yield return $"{path} writes {{{part.Name}}} with a constraint, a default, ? or *: write {{{part.Name}}} as the contract does, so that its check answers a bad value with 400 (a constraint answers 404)";
        }

        var taken = new List<Taken>();
        var own = new List<string>();
        var whole = new List<string>();
        foreach (var parameter in endpoint.Metadata.GetMetadata<MethodInfo>()?.GetParameters() ?? [])
        {
            if (parameter.ParameterType == typeof(HttpContext) || parameter.ParameterType == typeof(HttpRequest))
            {
                whole.Add(parameter.ParameterType.Name);
                continue;
            }

            if (parameter.ParameterType != typeof(Paging)
                && parameter.ParameterType.GetMethods(BindingFlags.Public | BindingFlags.Static).Any(method => method.Name == "BindAsync"))
            {
                own.Add(parameter.Name ?? parameter.ParameterType.Name);
                continue;
            }

            taken.AddRange(TakenBy(parameter, endpoint.RoutePattern));
        }

        foreach (var method in methods)
        {
            var where = $"{method} {path}";
            if (Contract.ParametersOf(method, endpoint.RoutePattern) is not { } listed)
            {
                yield return $"{where} is not in the contract: add the operation to specs/truth/contracts first";
                continue;
            }

            foreach (var type in whole)
            {
                yield return $"{where} takes the {type}, which reads the request past the contract's checks: take the body and each route and query value as a parameter of the handler (an HttpResponse may set headers and cookies)";
            }

            foreach (var parameter in own)
            {
                yield return $"{where} reads {parameter} with its own BindAsync: take each contract parameter as a parameter of the handler";
            }

            foreach (var parameter in listed)
            {
                var match = taken.Find(entry => entry.Name == parameter.Name && entry.InPath == parameter.InPath);
                if (match is null)
                {
                    yield return $"{where} does not take the {PlaceOf(parameter.InPath)} parameter {parameter.Name}, which the contract lists";
                    continue;
                }

                if (!Fits(match.Type, parameter.Schema))
                {
                    yield return $"{where} takes {parameter.Name} as {NameOf(match.Type)}: the contract's is {Shown(parameter.Schema)}";
                }

                if (!parameter.Required && !parameter.Schema.TryGetProperty("default", out _) && !match.Optional)
                {
                    yield return $"{where} needs {parameter.Name}, which the contract lets a caller leave out: make it nullable";
                }
            }

            foreach (var entry in taken.Where(entry => !listed.Any(parameter => parameter.Name == entry.Name && parameter.InPath == entry.InPath)))
            {
                yield return $"{where} takes the {PlaceOf(entry.InPath)} parameter {entry.Name}, which the contract does not list";
            }
        }
    }

    // What minimal API reads from the route and the query, by its rules for a parameter without an attribute;
    // Paging reads the contract's shared limit and offset.
    private static IEnumerable<Taken> TakenBy(ParameterInfo parameter, RoutePattern pattern)
    {
        if (parameter.ParameterType == typeof(Paging))
        {
            return [new("limit", false, typeof(int), true), new("offset", false, typeof(int), true)];
        }

        var attributes = parameter.GetCustomAttributes(true);
        var route = attributes.OfType<IFromRouteMetadata>().FirstOrDefault();
        var query = attributes.OfType<IFromQueryMetadata>().FirstOrDefault();
        if (route is null
            && query is null
            && (!IsText(parameter.ParameterType)
                || attributes.Any(attribute => attribute is IFromHeaderMetadata or IFromBodyMetadata or IFromFormMetadata or IFromServiceMetadata or FromKeyedServicesAttribute)))
        {
            return [];
        }

        var name = route?.Name ?? query?.Name ?? parameter.Name!;
        var inPath = route is not null || (query is null && pattern.GetParameter(name) is not null);
        return [new(name, inPath, parameter.ParameterType, IsOptional(parameter))];
    }

    // A type minimal API reads from text: a string, an enum, a type with TryParse, or an array of one.
    private static bool IsText(Type type)
    {
        type = type.IsArray ? type.GetElementType()! : type;
        type = Nullable.GetUnderlyingType(type) ?? type;
        return type == typeof(string)
            || type.IsEnum
            || type.GetMethods(BindingFlags.Public | BindingFlags.Static).Any(method => method.Name == "TryParse");
    }

    // Minimal API lets a caller leave out a parameter with a default, or one that takes null.
    private static bool IsOptional(ParameterInfo parameter) =>
        parameter.HasDefaultValue
        || Nullable.GetUnderlyingType(parameter.ParameterType) is not null
        || (!parameter.ParameterType.IsValueType && new NullabilityInfoContext().Create(parameter).WriteState == NullabilityState.Nullable);

    private static bool Fits(Type taken, JsonElement schema)
    {
        schema = Contract.Resolve(schema);
        taken = Nullable.GetUnderlyingType(taken) ?? taken;
        return StringOf(schema, "type") == "array"
            ? taken.IsArray && Fits(taken.GetElementType()!, schema.GetProperty("items"))
            : schema.TryGetProperty("enum", out var values)
                ? taken.IsEnum && Enum.GetValues(taken).Cast<Enum>().Select(ContractEnums.TextOf).Order(StringComparer.Ordinal).SequenceEqual(Sorted(values))
                : TypeOf(schema) == taken;
    }

    private static string Shown(JsonElement schema)
    {
        schema = Contract.Resolve(schema);
        return StringOf(schema, "type") == "array"
            ? $"an array of {Shown(schema.GetProperty("items"))}"
            : schema.TryGetProperty("enum", out var values)
                ? $"an enum of {string.Join(", ", Sorted(values))}"
                : TypeOf(schema)?.Name ?? "a value minimal API does not read from text";
    }

    // The type NSwag gives the contract's schema.
    private static Type? TypeOf(JsonElement schema) => (StringOf(schema, "type"), StringOf(schema, "format")) switch
    {
        ("integer", "int64") => typeof(long),
        ("integer", _) => typeof(int),
        ("number", "float") => typeof(float),
        ("number", "decimal") => typeof(decimal),
        ("number", _) => typeof(double),
        ("boolean", _) => typeof(bool),
        ("string", "uuid") => typeof(Guid),
        ("string", "date") => typeof(DateOnly),
        ("string", "date-time") => typeof(DateTimeOffset),
        ("string", _) => typeof(string),
        _ => null,
    };

    private static IOrderedEnumerable<string> Sorted(JsonElement values) =>
        values.EnumerateArray().Select(value => value.GetString() ?? "").Order(StringComparer.Ordinal);

    private static string? StringOf(JsonElement schema, string keyword) =>
        schema.TryGetProperty(keyword, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    private static string PlaceOf(bool inPath) => inPath ? "path" : "query";

    private static string NameOf(Type type) =>
        type.IsArray
            ? $"{NameOf(type.GetElementType()!)}[]"
            : Nullable.GetUnderlyingType(type) is { } underlying
                ? NameOf(underlying)
                : type.IsGenericType ? $"{type.Name.Split('`')[0]}<{string.Join(", ", type.GetGenericArguments().Select(NameOf))}>" : type.Name;

    private sealed record Taken(string Name, bool InPath, Type Type, bool Optional);

    // Production runs no migration when it starts: reading the endpoints needs no database.
    private sealed class EndpointFactory : WebApplicationFactory<Program>
    {
        protected override IHost CreateHost(IHostBuilder builder)
        {
            builder.ConfigureHostConfiguration(config => config.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    [HostDefaults.EnvironmentKey] = Environments.Production,
                    ["ConnectionStrings:DefaultConnection"] = "Host=localhost",
                    ["CORS_ORIGIN"] = "http://localhost:3000",
                }));
            return base.CreateHost(builder);
        }
    }
}

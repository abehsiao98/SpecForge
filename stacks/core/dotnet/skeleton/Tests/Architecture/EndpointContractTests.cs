using System.Reflection;
using System.Text.Json;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.Http;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.Routing.Patterns;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Architecture;

// The compiler holds a TypedResults return to the endpoint's declared type; this holds that type to the contract,
// and the route and query values the handler takes to the contract's parameters.
public sealed class EndpointContractTests
{
    private static readonly string? ContractNamespace = typeof(Generated.Health).Namespace;

    [Fact]
    public void EndpointsReadAndAnswerContractTypes() => AssertNone(AnswerProblems);

    [Fact]
    public void EndpointsTakeTheContractsParameters() => AssertNone(ParameterProblems);

    private static void AssertNone(Func<RouteEndpoint, IEnumerable<string>> problemsOf)
    {
        using var factory = new EndpointFactory();
        var problems = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints
            .OfType<RouteEndpoint>()
            .SelectMany(problemsOf)
            .ToList();
        Assert.True(problems.Count == 0, string.Join(Environment.NewLine, problems));
    }

    private static IEnumerable<string> AnswerProblems(RouteEndpoint endpoint)
    {
        var name = endpoint.DisplayName ?? endpoint.RoutePattern.RawText;
        if (endpoint.Metadata.GetMetadata<IAcceptsMetadata>()?.RequestType is { } body && !IsContract(body))
        {
            yield return $"{name} reads a {body.Name}, not a contract type";
        }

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

        foreach (var answer in answers.Where(answer => answer.Type is { } type && type != typeof(void) && !IsContract(type)))
        {
            yield return $"{name} answers {answer.StatusCode} with a {answer.Type!.Name}, not a contract type";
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

        if (!typeof(IResult).IsAssignableFrom(returned))
        {
            return IsContract(returned) ? [] : [$"{name} returns {NameOf(returned)}, not a contract type"];
        }

        // Results<A, B> answers as A or as B.
        Type[] results = returned.IsGenericType && returned.GetGenericArguments().All(typeof(IResult).IsAssignableFrom)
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

        // JsonHttpResult<T> declares its answer without T.
        return result.IsGenericType && result.GetGenericArguments() is [var value] && !IsContract(value)
            ? [$"{name} returns {NameOf(result)} of {NameOf(value)}, not a contract type"]
            : [];
    }

    private static IEnumerable<string> ParameterProblems(RouteEndpoint endpoint)
    {
        var path = endpoint.RoutePattern.RawText;
        var methods = endpoint.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods ?? [];
        if (methods.Count == 0)
        {
            yield return $"{path} answers every method: map it with MapGet, MapPost, MapPut or MapDelete";
            yield break;
        }

        var taken = new List<Taken>();
        var own = new List<string>();
        foreach (var parameter in endpoint.Metadata.GetMetadata<MethodInfo>()?.GetParameters() ?? [])
        {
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
        type.IsArray ? $"{NameOf(type.GetElementType()!)}[]" : (Nullable.GetUnderlyingType(type) ?? type).Name.Split('`')[0];

    private static bool IsContract(Type type) =>
        type.Namespace == ContractNamespace
        || (type.IsArray && IsContract(type.GetElementType()!))
        || (type.IsGenericType
            && type.GetGenericArguments() is [var item]
            && typeof(IEnumerable<>).MakeGenericType(item).IsAssignableFrom(type)
            && IsContract(item));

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

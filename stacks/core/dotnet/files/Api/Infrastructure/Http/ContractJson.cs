using System.Text.Json;
using System.Text.Json.Serialization.Metadata;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Http;

// Request and response bodies as the contract writes them. ContractRequests has checked a request before it is read here.
internal static class ContractJson
{
    private static readonly string? ContractNamespace = typeof(Generated.Health).Namespace;

    // A client's, such as a test's: it writes and reads bodies as the server does.
    public static JsonSerializerOptions Options { get; } = Create();

    public static void Configure(JsonSerializerOptions options)
    {
        options.Converters.Add(new ContractEnumConverterFactory());
        options.Converters.Add(new ContractTimeConverter());
        options.TypeInfoResolver = (options.TypeInfoResolver ?? new DefaultJsonTypeInfoResolver()).WithAddedModifier(Modify);
    }

    private static JsonSerializerOptions Create()
    {
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        Configure(options);
        options.MakeReadOnly();
        return options;
    }

    private static void Modify(JsonTypeInfo type)
    {
        if (type.Kind != JsonTypeInfoKind.Object || type.Type.Namespace != ContractNamespace)
        {
            return;
        }

        foreach (var property in type.Properties)
        {
            // NSwag puts STJ's enum converter on each enum property: it reads numbers and writes C# names.
            if ((Nullable.GetUnderlyingType(property.PropertyType) ?? property.PropertyType).IsEnum)
            {
                property.CustomConverter = null;
            }

            // An optional field without a value is left out, not sent as null.
            if (!property.IsRequired)
            {
                property.ShouldSerialize = static (_, value) => value is not null;
            }
        }
    }
}

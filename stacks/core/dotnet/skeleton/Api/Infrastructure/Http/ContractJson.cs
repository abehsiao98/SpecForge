using System.Globalization;
using System.Runtime.CompilerServices;
using System.Text.Json;
using System.Text.Json.Serialization.Metadata;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Http;

// Request and response bodies as the contract writes them; every field error is reported under its path.
public static class ContractJson
{
    private static readonly string? ContractNamespace = typeof(Generated.Health).Namespace;

    // Which required fields an object being read has received; STJ's own check names them only in its message.
    private static readonly ConditionalWeakTable<object, HashSet<string>> Received = [];

    // A client's, such as a test's: it writes and reads bodies as the server does.
    public static JsonSerializerOptions Options { get; } = Create();

    public static void Configure(JsonSerializerOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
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

        CheckReceived(type);
    }

    // A required field left out, and a null in a list of objects: AddValidation skips the null, and the
    // handler would meet it.
    private static void CheckReceived(JsonTypeInfo type)
    {
        var required = type.Properties.Where(property => property.IsRequired && property.Set is not null).ToArray();
        var lists = type.Properties
            .Where(property => property.Get is not null && typeof(IEnumerable<object>).IsAssignableFrom(property.PropertyType))
            .ToArray();
        if (required.Length == 0 && lists.Length == 0)
        {
            return;
        }

        foreach (var property in required)
        {
            var set = property.Set!;
            var name = property.Name;
            property.IsRequired = false;
            property.Set = (target, value) =>
            {
                set(target, value);
                Received.GetOrCreateValue(target).Add(name);
            };
        }

        var previous = type.OnDeserialized;
        type.OnDeserialized = target =>
        {
            previous?.Invoke(target);
            var received = Received.TryGetValue(target, out var names) ? names : [];
            Received.Remove(target);
            string[] missing =
            [
                .. required.Select(property => property.Name).Where(name => !received.Contains(name)),
                .. lists.SelectMany(property => NullItems(property, target)),
            ];
            if (missing.Length > 0)
            {
                throw new MissingFieldsException(missing);
            }
        };
    }

    private static IEnumerable<string> NullItems(JsonPropertyInfo property, object target) =>
        property.Get!(target) is IEnumerable<object?> items
            ? items.Select((item, index) => item is null ? string.Create(CultureInfo.InvariantCulture, $"{property.Name}[{index}]") : null)
                .OfType<string>()
            : [];
}

// STJ adds the path of the object the fields are missing from.
public sealed class MissingFieldsException(IReadOnlyList<string> fields) : JsonException
{
    public IReadOnlyList<string> Fields { get; } = fields;
}

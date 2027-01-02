using System.Collections.Concurrent;
using System.Diagnostics.CodeAnalysis;
using System.Reflection;
using System.Runtime.Serialization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Http;

// An enum travels and is stored as the contract's string (NSwag's [EnumMember]), matched exactly: no C# names, other
// casing or numbers.
internal static class ContractEnums
{
    private static readonly ConcurrentDictionary<Type, Dictionary<string, Enum>> Values = new();

    public static bool TryParse(Type type, string? text, [NotNullWhen(true)] out Enum? value)
    {
        value = null;
        return text is not null && ValuesOf(type).TryGetValue(text, out value);
    }

    public static Enum Parse(Type type, string text) =>
        TryParse(type, text, out var value) ? value : throw new InvalidOperationException($"{type.Name} has no value \"{text}\"");

    public static string TextOf(Enum value) =>
        ValuesOf(value.GetType()).First(pair => pair.Value.Equals(value)).Key;

    private static Dictionary<string, Enum> ValuesOf(Type type) => Values.GetOrAdd(type, static type =>
        type.GetFields(BindingFlags.Public | BindingFlags.Static).ToDictionary(
            field => field.GetCustomAttribute<EnumMemberAttribute>()?.Value ?? field.Name,
            field => (Enum)field.GetValue(null)!,
            StringComparer.Ordinal));
}

internal sealed class ContractEnumConverterFactory : JsonConverterFactory
{
    public override bool CanConvert(Type typeToConvert) => typeToConvert is { IsEnum: true };

    public override JsonConverter CreateConverter(Type typeToConvert, JsonSerializerOptions options) =>
        (JsonConverter)Activator.CreateInstance(typeof(ContractEnumConverter<>).MakeGenericType(typeToConvert))!;
}

file sealed class ContractEnumConverter<TEnum> : JsonConverter<TEnum>
    where TEnum : struct, Enum
{
    public override TEnum Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options) =>
        reader.TokenType == JsonTokenType.String && ContractEnums.TryParse(typeof(TEnum), reader.GetString(), out var value)
            ? (TEnum)value
            : throw new JsonException();

    public override void Write(Utf8JsonWriter writer, TEnum value, JsonSerializerOptions options) =>
        writer.WriteStringValue(ContractEnums.TextOf(value));
}

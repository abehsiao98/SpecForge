using System.Text.Json;
using {{PROJECT_NAMESPACE}}.Infrastructure.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Metadata.Conventions;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Data;

// What is stored reads as the contract spells it: an enum as its string, in a column of its own, a list or a
// JSON column, and a JSON column's fields in camelCase. EF Core alone stores the C# names.
internal sealed class ContractStorage : IModelFinalizingConvention
{
    public void ProcessModelFinalizing(IConventionModelBuilder modelBuilder, IConventionContext<IConventionModelBuilder> context)
    {
        foreach (var type in modelBuilder.Metadata.GetEntityTypes().SelectMany(WithComplexTypes))
        {
            foreach (var property in type.GetDeclaredProperties())
            {
                StoreEnumsAsText(property);
                if (type.IsMappedToJson())
                {
                    property.SetJsonPropertyName(JsonNamingPolicy.CamelCase.ConvertName(property.Name));
                }
            }

            foreach (var nested in type.GetDeclaredComplexProperties().Where(_ => type.IsMappedToJson()))
            {
                nested.SetJsonPropertyName(JsonNamingPolicy.CamelCase.ConvertName(nested.Name));
            }
        }
    }

    private static void StoreEnumsAsText(IConventionProperty property)
    {
        if (ConverterOf(property.ClrType) is { } converter)
        {
            property.SetValueConverter(converter);
        }
        else if (property.GetElementType() is { } element && ConverterOf(element.ClrType) is { } elementConverter)
        {
            element.SetValueConverter(elementConverter);
        }
    }

    private static IEnumerable<IConventionTypeBase> WithComplexTypes(IConventionTypeBase type) =>
        type.GetDeclaredComplexProperties().SelectMany(property => WithComplexTypes(property.ComplexType)).Prepend(type);

    private static Type? ConverterOf(Type type) =>
        (Nullable.GetUnderlyingType(type) ?? type) is { IsEnum: true } enumType
            ? typeof(ContractEnumColumn<>).MakeGenericType(enumType)
            : null;
}

file sealed class ContractEnumColumn<TEnum>() : ValueConverter<TEnum, string>(
    value => ContractEnums.TextOf(value),
    text => (TEnum)ContractEnums.Parse(typeof(TEnum), text))
    where TEnum : struct, Enum;

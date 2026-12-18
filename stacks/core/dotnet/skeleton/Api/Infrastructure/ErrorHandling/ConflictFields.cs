using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;

public static class ConflictFields
{
    private const string Annotation = "ConflictField";

    public static IndexBuilder<TEntity> ReportsConflictOn<TEntity>(this IndexBuilder<TEntity> index, string field)
    {
        ArgumentNullException.ThrowIfNull(index);
        return index.HasAnnotation(Annotation, field);
    }

    internal static string? Of(IModel? model, string? constraint) =>
        model?.GetEntityTypes()
            .SelectMany(entity => entity.GetIndexes())
            .FirstOrDefault(index => index.GetMappedTableIndexes().Any(table => table.Name == constraint))
            ?.FindAnnotation(Annotation)?.Value as string;
}

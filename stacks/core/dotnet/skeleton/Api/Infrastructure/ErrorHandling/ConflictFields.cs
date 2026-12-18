using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;

// Marks a unique index whose conflicts name a request field: a value repeated in it answers 409 with
// the field in `errors`, which the web shows on that field. In the entity's configuration:
//   builder.HasIndex(u => u.Email).IsUnique().ReportsConflictOn("email");
// Only the model snapshot records it: changing it needs no migration.
public static class ConflictFields
{
    private const string Annotation = "ConflictField";

    public static IndexBuilder<TEntity> ReportsConflictOn<TEntity>(this IndexBuilder<TEntity> index, string field)
    {
        ArgumentNullException.ThrowIfNull(index);
        return index.HasAnnotation(Annotation, field);
    }

    // The request field marked on the model's unique index the database named, if any.
    internal static string? Of(IModel? model, string? constraint) =>
        model?.GetEntityTypes()
            .SelectMany(entity => entity.GetIndexes())
            .FirstOrDefault(index => index.GetMappedTableIndexes().Any(table => table.Name == constraint))
            ?.FindAnnotation(Annotation)?.Value as string;
}

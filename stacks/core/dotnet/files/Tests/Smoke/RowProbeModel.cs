using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

// In AppDbContext's own model, so a convention AppDbContext loses fails here.
public sealed class RowProbeModel(ModelCustomizerDependencies dependencies) : RelationalModelCustomizer(dependencies)
{
    public const string Schema = "row_probe";

    public override void Customize(ModelBuilder modelBuilder, DbContext context)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);
        modelBuilder.Entity<RowProbeRow>(row =>
        {
            row.ToTable("probe", Schema, table => table.ExcludeFromMigrations());
            row.ComplexCollection(r => r.Parts, parts =>
            {
                parts.ToJson();
                parts.ComplexProperty(part => part.InnerPart, inner => inner.Ignore(part => part.InnerPart));
            });
        });
        base.Customize(modelBuilder, context);
    }
}

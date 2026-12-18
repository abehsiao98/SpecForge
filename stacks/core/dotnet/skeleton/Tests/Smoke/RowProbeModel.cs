using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

// Puts the row probe's table into AppDbContext's own model, ahead of the app's configurations and
// conventions: the probe is named, typed and version-checked as the app's tables are, so a convention
// AppDbContext loses fails here. In a schema of its own, which the scenario cleanup (ScenarioHooks
// empties public) never touches, and outside the migrations: RowStampSteps creates it.
public sealed class RowProbeModel(ModelCustomizerDependencies dependencies) : RelationalModelCustomizer(dependencies)
{
    public const string Schema = "row_probe";

    public override void Customize(ModelBuilder modelBuilder, DbContext context)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);
        modelBuilder.Entity<RowProbeRow>().ToTable("probe", Schema, table => table.ExcludeFromMigrations());
        base.Customize(modelBuilder, context);
    }
}

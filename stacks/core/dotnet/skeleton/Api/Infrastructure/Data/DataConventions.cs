using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Metadata.Conventions;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Data;

// Where the project's data conventions (techstack.md 設計慣例) differ from EF Core's own defaults.
// Every context of the app applies them.
public static class DataConventions
{
    // Before the model is built.
    public static void Apply(ModelConfigurationBuilder configurationBuilder)
    {
        ArgumentNullException.ThrowIfNull(configurationBuilder);
        // Deleting a row that others refer to is refused (409) instead of taking them with it. A
        // cascade the data model asks for is written in the entity's configuration.
        configurationBuilder.Conventions.Remove<CascadeDeleteConvention>();
        configurationBuilder.Properties<Enum>().HaveConversion<string>();
    }

    // After every entity's configuration: an update saves only if the row is still at the Version it
    // was read at (RowWrites.ExpectVersion), else 409.
    public static void Finish(ModelBuilder modelBuilder)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);
        var versions = modelBuilder.Model.GetEntityTypes()
            .Select(entity => entity.FindProperty(RowStamps.Version))
            .OfType<IMutableProperty>();
        foreach (var version in versions)
        {
            version.IsConcurrencyToken = true;
        }
    }
}

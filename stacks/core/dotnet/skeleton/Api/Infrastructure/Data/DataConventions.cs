using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Metadata.Conventions;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Data;

public static class DataConventions
{
    public static void Apply(ModelConfigurationBuilder configurationBuilder)
    {
        ArgumentNullException.ThrowIfNull(configurationBuilder);
        // Deleting a row that others refer to answers 409 instead of taking them with it.
        configurationBuilder.Conventions.Remove<CascadeDeleteConvention>();
        configurationBuilder.Properties<Enum>().HaveConversion<string>();
    }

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

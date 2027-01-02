using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Metadata.Conventions;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Data;

internal static class DataConventions
{
    public static void Apply(ModelConfigurationBuilder configurationBuilder)
    {
        // Deleting a row that others refer to answers 409 instead of taking them with it.
        configurationBuilder.Conventions.Remove<CascadeDeleteConvention>();
        configurationBuilder.Conventions.Add(_ => new ContractStorage());
    }

    public static void Finish(ModelBuilder modelBuilder)
    {
        var versions = modelBuilder.Model.GetEntityTypes()
            .Select(entity => entity.FindProperty(RowStamps.Version))
            .OfType<IMutableProperty>();
        foreach (var version in versions)
        {
            version.IsConcurrencyToken = true;
        }
    }
}

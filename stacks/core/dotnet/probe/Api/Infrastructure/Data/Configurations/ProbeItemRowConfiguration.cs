using {{PROJECT_NAMESPACE}}.Infrastructure.Data.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Data.Configurations;

public sealed class ProbeItemRowConfiguration : IEntityTypeConfiguration<ProbeItemRow>
{
    public void Configure(EntityTypeBuilder<ProbeItemRow> builder)
    {
        ArgumentNullException.ThrowIfNull(builder);
        builder.ToTable("probe_items");
        builder.ComplexCollection(row => row.Lines, lines => lines.ToJson());
        builder.HasIndex(row => row.Status);
        builder.HasIndex(row => row.UpdatedAt);
    }
}

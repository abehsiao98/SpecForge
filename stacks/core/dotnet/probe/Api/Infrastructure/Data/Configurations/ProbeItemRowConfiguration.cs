using {{PROJECT_NAMESPACE}}.Infrastructure.Data.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Data.Configurations;

internal sealed class ProbeItemRowConfiguration : IEntityTypeConfiguration<ProbeItemRow>
{
    public void Configure(EntityTypeBuilder<ProbeItemRow> builder)
    {
        builder.ToTable("probe_items");
        builder.Property(row => row.Details).HasColumnType("jsonb");
        builder.ComplexCollection(row => row.Lines, lines => lines.ToJson());
        builder.HasIndex(row => row.Status);
        builder.HasIndex(row => row.UpdatedAt);
    }
}

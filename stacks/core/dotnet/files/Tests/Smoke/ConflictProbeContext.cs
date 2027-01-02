using {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;
using Microsoft.EntityFrameworkCore;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

public sealed class ConflictProbeContext(DbContextOptions<ConflictProbeContext> options) : DbContext(options)
{
    public const string Schema = "conflict_probe";

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        ArgumentNullException.ThrowIfNull(modelBuilder);
        modelBuilder.HasDefaultSchema(Schema);
        modelBuilder.Entity<ConflictProbeRow>(row =>
        {
            row.ToTable("probe");
            row.HasIndex(r => r.Code).IsUnique().HasDatabaseName("probe_code_unique").ReportsConflictOn("code");
            row.HasOne<ConflictProbeRow>().WithMany().HasForeignKey(r => r.ParentId);
        });
    }
}

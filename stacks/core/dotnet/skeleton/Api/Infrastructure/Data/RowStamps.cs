using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Data;

public sealed class RowStamps(TimeProvider time) : SaveChangesInterceptor
{
    public const string CreatedAt = "CreatedAt";

    public const string UpdatedAt = "UpdatedAt";

    public const string Version = "Version";

    public override InterceptionResult<int> SavingChanges(DbContextEventData eventData, InterceptionResult<int> result)
    {
        Stamp(eventData);
        return base.SavingChanges(eventData, result);
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        Stamp(eventData);
        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    private static bool Has(EntityEntry entry, string property) => entry.Metadata.FindProperty(property) is not null;

    private void Stamp(DbContextEventData eventData)
    {
        ArgumentNullException.ThrowIfNull(eventData);
        var now = time.GetUtcNow();
        foreach (var entry in eventData.Context?.ChangeTracker.Entries() ?? [])
        {
            if (entry.State == EntityState.Added)
            {
                Set(entry, CreatedAt, now);
                Set(entry, UpdatedAt, now);
                Set(entry, Version, 1);
            }
            else if (entry.State == EntityState.Modified)
            {
                KeepCreatedAt(entry);
                Set(entry, UpdatedAt, now);
                // Without ExpectVersion, a version the request brought would go unchecked.
                if (Has(entry, Version)
                    && (int)entry.Property(Version).CurrentValue! != (int)entry.Property(Version).OriginalValue! + 1)
                {
                    throw new InvalidOperationException(
                        "Call db.ExpectVersion(row, version) before saving a change to a row with a version: the version the request brought, or row.Version for a change of the app's own.");
                }
            }
        }
    }

    private static void KeepCreatedAt(EntityEntry entry)
    {
        if (!Has(entry, CreatedAt) || !entry.Property(CreatedAt).IsModified)
        {
            return;
        }

        var createdAt = entry.Property(CreatedAt);
        if (!Equals(createdAt.CurrentValue, createdAt.OriginalValue) || Equals(createdAt.CurrentValue, default(DateTimeOffset)))
        {
            throw new InvalidOperationException(
                "An update would change CreatedAt: read the row with AsTracking() and change its properties.");
        }

        createdAt.IsModified = false;
    }

    private static void Set(EntityEntry entry, string property, object value)
    {
        if (Has(entry, property))
        {
            entry.Property(property).CurrentValue = value;
        }
    }
}

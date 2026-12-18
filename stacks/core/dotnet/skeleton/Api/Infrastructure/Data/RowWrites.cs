using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Query;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Data;

// The writes a slice needs besides Add, Remove and SaveChanges (techstack.md 設計慣例).
public static class RowWrites
{
    // Saves the row only if it is still at the version the request read, else 409: a later save does
    // not overwrite an earlier one. Every change to a row with a version calls it (RowStamps refuses one
    // that does not); a change of the app's own brings the version it read, row.Version. The row is read
    // with AsTracking(), as for any change.
    public static void ExpectVersion<TEntity>(this DbContext db, TEntity entity, int version)
        where TEntity : class
    {
        ArgumentNullException.ThrowIfNull(db);
        var entry = db.Entry(entity);
        if (entry.State == EntityState.Detached)
        {
            throw new InvalidOperationException("Read the row with AsTracking() to change it: SaveChanges skips a row it does not track.");
        }

        // The row's own UPDATE checks the first and writes the second, also when only its child rows
        // changed.
        var stamp = entry.Property(RowStamps.Version);
        stamp.OriginalValue = version;
        stamp.CurrentValue = version + 1;
    }

    // ExecuteUpdateAsync, which BannedSymbols.txt bans elsewhere (.editorconfig lets this file call it),
    // that also moves UpdatedAt and, where the table has one, Version.
    public static Task<int> ExecuteStampedUpdateAsync<TEntity>(
        this IQueryable<TEntity> rows,
        TimeProvider time,
        Action<UpdateSettersBuilder<TEntity>> setters,
        CancellationToken cancellationToken)
        where TEntity : class
    {
        ArgumentNullException.ThrowIfNull(time);
        ArgumentNullException.ThrowIfNull(setters);
        var now = time.GetUtcNow();
        var versioned = typeof(TEntity).GetProperty(RowStamps.Version) is not null;
        return rows.ExecuteUpdateAsync(
            set =>
            {
                setters(set);
                set.SetProperty(row => EF.Property<DateTimeOffset>(row, RowStamps.UpdatedAt), now);
                if (versioned)
                {
                    set.SetProperty(
                        row => EF.Property<int>(row, RowStamps.Version),
                        row => EF.Property<int>(row, RowStamps.Version) + 1);
                }
            },
            cancellationToken);
    }
}

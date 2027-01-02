using System.Linq.Expressions;
using System.Runtime.CompilerServices;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Query;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Data;

internal static class RowWrites
{
    // What the user reads when the row has moved on: the database finds out only when saving.
    private static readonly ConditionalWeakTable<object, string> ToldWhenStale = [];

    public static string? StaleTextOf(object entity) => ToldWhenStale.TryGetValue(entity, out var told) ? told : null;

    // Without a text, the infrastructure's own is told.
    public static void ExpectVersion<TEntity>(this DbContext db, TEntity entity, int version, string? told = null)
        where TEntity : class
    {
        var entry = db.Entry(entity);
        if (entry.State == EntityState.Detached)
        {
            throw new InvalidOperationException("Read the row with AsTracking() to change it: SaveChanges skips a row it does not track.");
        }

        var stamp = entry.Property(RowStamps.Version);
        stamp.OriginalValue = version;
        stamp.CurrentValue = version + 1;
        if (told is not null)
        {
            ToldWhenStale.AddOrUpdate(entity, told);
        }
    }

    // The condition is asked for, so that no call deletes or changes a whole table by leaving it out.
    public static Task<int> DeleteWhereAsync<TEntity>(
        this IQueryable<TEntity> rows,
        Expression<Func<TEntity, bool>> condition,
        CancellationToken cancellationToken)
        where TEntity : class =>
        rows.Where(condition).ExecuteDeleteAsync(cancellationToken);

    public static Task<int> UpdateWhereAsync<TEntity>(
        this IQueryable<TEntity> rows,
        Expression<Func<TEntity, bool>> condition,
        TimeProvider time,
        Action<UpdateSettersBuilder<TEntity>> setters,
        CancellationToken cancellationToken)
        where TEntity : class
    {
        var now = time.GetUtcNow();
        var versioned = typeof(TEntity).GetProperty(RowStamps.Version) is not null;
        return rows.Where(condition).ExecuteUpdateAsync(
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

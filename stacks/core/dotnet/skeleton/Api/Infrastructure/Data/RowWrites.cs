using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Query;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Data;

public static class RowWrites
{
    public static void ExpectVersion<TEntity>(this DbContext db, TEntity entity, int version)
        where TEntity : class
    {
        ArgumentNullException.ThrowIfNull(db);
        var entry = db.Entry(entity);
        if (entry.State == EntityState.Detached)
        {
            throw new InvalidOperationException("Read the row with AsTracking() to change it: SaveChanges skips a row it does not track.");
        }

        var stamp = entry.Property(RowStamps.Version);
        stamp.OriginalValue = version;
        stamp.CurrentValue = version + 1;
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
        ArgumentNullException.ThrowIfNull(time);
        ArgumentNullException.ThrowIfNull(setters);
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

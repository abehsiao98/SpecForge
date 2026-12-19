using System.Globalization;
using Microsoft.EntityFrameworkCore;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Data;

// The contract's paging, answered as items and total: ContractParameters has checked limit and offset
// against the contract's shared Limit and Offset, and given them their defaults.
public sealed record Paging(int Limit, int Offset)
{
    public static ValueTask<Paging?> BindAsync(HttpContext context)
    {
        ArgumentNullException.ThrowIfNull(context);
        return ValueTask.FromResult<Paging?>(new Paging(Read(context, "limit"), Read(context, "offset")));
    }

    // Ordered by the caller's keys, then by id: rows with equal keys keep their place from page to page.
    public async Task<(List<TRow> Items, int Total)> ReadAsync<TRow>(IOrderedQueryable<TRow> rows, CancellationToken cancellationToken)
        where TRow : class
    {
        var total = await rows.CountAsync(cancellationToken);
        var items = await rows.ThenBy(row => EF.Property<Guid>(row, "Id")).Skip(Offset).Take(Limit).ToListAsync(cancellationToken);
        return (items, total);
    }

    private static int Read(HttpContext context, string name) =>
        int.Parse(context.Request.Query[name].ToString(), CultureInfo.InvariantCulture);
}

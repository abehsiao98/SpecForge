using {{PROJECT_NAMESPACE}}.Generated;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data.Entities;
using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;
using Microsoft.AspNetCore.Http.HttpResults;

namespace {{PROJECT_NAMESPACE}}.Features.ProbeItems.ListProbeItems;

internal sealed class ListProbeItemsEndpoint : IEndpointModule
{
    public void MapEndpoints(IEndpointRouteBuilder app) => app.MapGet("/probe-items", Handle);

    private static async Task<Ok<ProbeItemPage>> Handle(
        AppDbContext db,
        Paging paging,
        CancellationToken ct,
        ProbeStatus? status = null,
        ProbeSort sort = ProbeSort.Newest,
        Guid[]? ids = null,
        bool? hasNote = null,
        DateTimeOffset? updatedSince = null,
        int? minQuantity = null,
        string? name = null)
    {
        var rows = db.Set<ProbeItemRow>().AsQueryable();
        if (status is { } wanted)
        {
            rows = rows.Where(row => row.Status == wanted);
        }

        if (ids is { Length: > 0 })
        {
            rows = rows.Where(row => ids.Contains(row.Id));
        }

        if (hasNote is { } noted)
        {
            rows = rows.Where(row => row.Note != null == noted);
        }

        if (updatedSince is { } since)
        {
            rows = rows.Where(row => row.UpdatedAt >= since);
        }

        if (minQuantity is { } least)
        {
            rows = rows.Where(row => row.Quantity >= least);
        }

        if (name is not null)
        {
            rows = rows.Where(row => row.Name == name);
        }

        var sorted = sort == ProbeSort.Oldest ? rows.OrderBy(row => row.UpdatedAt) : rows.OrderByDescending(row => row.UpdatedAt);
        var (items, total) = await paging.ReadAsync(sorted, ct);
        return TypedResults.Ok(new ProbeItemPage { Items = [.. items.Select(row => row.ToContract())], Total = total });
    }
}

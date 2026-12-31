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
        DateTimeOffset? updatedSince = null,
        int? minQuantity = null,
        string? name = null)
    {
        var rows = db.Set<ProbeItemRow>().AsQueryable();
        if (status is { } wanted)
        {
            rows = rows.Where(row => row.Status == wanted);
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

        var (items, total) = await paging.ReadAsync(rows.OrderByDescending(row => row.UpdatedAt), ct);
        return TypedResults.Ok(new ProbeItemPage { Items = [.. items.Select(row => row.ToContract())], Total = total });
    }
}

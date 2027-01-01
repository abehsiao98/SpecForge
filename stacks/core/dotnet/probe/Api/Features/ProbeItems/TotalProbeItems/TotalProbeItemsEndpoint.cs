using {{PROJECT_NAMESPACE}}.Generated;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data.Entities;
using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace {{PROJECT_NAMESPACE}}.Features.ProbeItems.TotalProbeItems;

internal sealed class TotalProbeItemsEndpoint : IEndpointModule
{
    public void MapEndpoints(IEndpointRouteBuilder app) => app.MapGet("/probe-items/total", Handle);

    private static async Task<Ok<ProbeTotal>> Handle(AppDbContext db, CancellationToken ct) =>
        TypedResults.Ok(new ProbeTotal { Total = await db.Set<ProbeItemRow>().CountAsync(ct) });
}

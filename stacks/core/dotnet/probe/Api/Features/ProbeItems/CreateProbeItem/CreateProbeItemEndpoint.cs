using {{PROJECT_NAMESPACE}}.Generated;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data.Entities;
using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;
using Microsoft.AspNetCore.Http.HttpResults;

namespace {{PROJECT_NAMESPACE}}.Features.ProbeItems.CreateProbeItem;

internal sealed class CreateProbeItemEndpoint : IEndpointModule
{
    public void MapEndpoints(IEndpointRouteBuilder app) => app.MapPost("/probe-items", Handle);

    private static async Task<Created<ProbeItem>> Handle(ProbeItemInput request, AppDbContext db, CancellationToken ct)
    {
        var row = ProbeItemRow.Create(request);
        db.Add(row);
        await db.SaveChangesAsync(ct);
        return TypedResults.Created($"/probe-items/{row.Id}", row.ToContract());
    }
}

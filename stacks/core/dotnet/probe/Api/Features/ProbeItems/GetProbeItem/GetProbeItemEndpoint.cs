using {{PROJECT_NAMESPACE}}.Domain.Exceptions;
using {{PROJECT_NAMESPACE}}.Generated;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data.Entities;
using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace {{PROJECT_NAMESPACE}}.Features.ProbeItems.GetProbeItem;

internal sealed class GetProbeItemEndpoint : IEndpointModule
{
    public void MapEndpoints(IEndpointRouteBuilder app) => app.MapGet("/probe-items/{id}", Handle);

    private static async Task<Ok<ProbeItem>> Handle(Guid id, AppDbContext db, CancellationToken ct)
    {
        var row = await db.Set<ProbeItemRow>().FirstOrDefaultAsync(row => row.Id == id, ct)
            ?? throw new NotFoundException("找不到這個探測項目。");
        return TypedResults.Ok(row.ToContract());
    }
}

using {{PROJECT_NAMESPACE}}.Domain.Exceptions;
using {{PROJECT_NAMESPACE}}.Generated;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data.Entities;
using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace {{PROJECT_NAMESPACE}}.Features.ProbeItems.UpdateProbeItem;

internal sealed class UpdateProbeItemEndpoint : IEndpointModule
{
    public void MapEndpoints(IEndpointRouteBuilder app) => app.MapPut("/probe-items/{id}", Handle);

    private static async Task<Ok<ProbeItem>> Handle(Guid id, ProbeItemChange request, AppDbContext db, CancellationToken ct)
    {
        var row = await db.Set<ProbeItemRow>().AsTracking().FirstOrDefaultAsync(row => row.Id == id, ct)
            ?? throw new NotFoundException("找不到這個探測項目。");
        row.Change(request);
        db.ExpectVersion(row, request.Version, "這個項目已經被別人改過");
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(row.ToContract());
    }
}

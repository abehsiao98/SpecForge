using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

// Writes the probe's rows the way a slice does. POST /row-probe adds one, PUT /row-probe/<id> renames
// one, bringing the version the client read, and POST /row-probe/rename-all renames every row at once.
// It runs after the app's own pipeline, inside its exception handler, so a version that moved on
// reaches AppExceptionHandler as a slice's would.
public sealed class RowProbeEndpoint : IStartupFilter
{
    public const string Path = "/row-probe";

    public const string RenameAll = Path + "/rename-all";

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        next(app);
        app.Run(async context =>
        {
            var db = context.RequestServices.GetRequiredService<AppDbContext>();
            var request = context.Request;
            if (HttpMethods.IsPost(request.Method) && request.Path == RenameAll)
            {
                var change = await request.ReadFromJsonAsync<RowProbeChange>()
                    ?? throw new InvalidOperationException("No new name in the request");
                var time = context.RequestServices.GetRequiredService<TimeProvider>();
                await db.Set<RowProbeRow>().ExecuteStampedUpdateAsync(
                    time,
                    set => set.SetProperty(row => row.Name, change.Name),
                    context.RequestAborted);
            }
            else if (HttpMethods.IsPost(request.Method) && request.Path == Path)
            {
                var row = await request.ReadFromJsonAsync<RowProbeRow>()
                    ?? throw new InvalidOperationException("No probe row in the request");
                db.Add(row);
                await db.SaveChangesAsync(context.RequestAborted);
            }
            else if (HttpMethods.IsPut(request.Method)
                && request.Path.StartsWithSegments(Path, out var rest)
                && Guid.TryParse(rest.Value?.TrimStart('/'), out var id))
            {
                var change = await request.ReadFromJsonAsync<RowProbeChange>()
                    ?? throw new InvalidOperationException("No new name in the request");
                var row = await db.Set<RowProbeRow>().AsTracking().FirstOrDefaultAsync(r => r.Id == id, context.RequestAborted);
                if (row is null)
                {
                    context.Response.StatusCode = StatusCodes.Status404NotFound;
                    return;
                }

                row.Name = change.Name;
                db.ExpectVersion(row, change.Version);
                await db.SaveChangesAsync(context.RequestAborted);
            }
            else
            {
                context.Response.StatusCode = StatusCodes.Status404NotFound;
                return;
            }

            context.Response.StatusCode = StatusCodes.Status204NoContent;
        });
    };
}

// A rename: the new name and, for one row, the version the client read.
public sealed record RowProbeChange(string Name, int Version);

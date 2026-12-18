using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

// POST /conflict-probe adds a probe row, DELETE /conflict-probe/<id> removes one. It runs after the
// app's own pipeline, inside its exception handler, so the database's error reaches
// AppExceptionHandler as a slice's would.
public sealed class ConflictProbeEndpoint : IStartupFilter
{
    public const string Path = "/conflict-probe";

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        next(app);
        app.Run(async context =>
        {
            // Its own context, disposed before the error reaches the handler, as a slice's may be.
            var options = context.RequestServices.GetRequiredService<DbContextOptions<ConflictProbeContext>>();
            await using var db = new ConflictProbeContext(options);
            if (HttpMethods.IsPost(context.Request.Method) && context.Request.Path == Path)
            {
                var row = await context.Request.ReadFromJsonAsync<ConflictProbeRow>()
                    ?? throw new InvalidOperationException("No probe row in the request");
                if (row.Id == Guid.Empty)
                {
                    row.Id = Guid.CreateVersion7();
                }

                // SaveChanges wraps the database's error in a DbUpdateException.
                db.Add(row);
                await db.SaveChangesAsync();
            }
            else if (HttpMethods.IsDelete(context.Request.Method)
                && context.Request.Path.StartsWithSegments(Path, out var rest)
                && Guid.TryParse(rest.Value?.TrimStart('/'), out var id))
            {
                // ExecuteDelete does not: the database's own error reaches the handler.
                await db.Set<ConflictProbeRow>().Where(row => row.Id == id).ExecuteDeleteAsync();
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

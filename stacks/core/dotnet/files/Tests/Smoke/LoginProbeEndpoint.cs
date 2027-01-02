using System.Security.Claims;
using {{PROJECT_NAMESPACE}}.Domain.Exceptions;
using {{PROJECT_NAMESPACE}}.Infrastructure.Http;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

public sealed class LoginProbeEndpoint : IStartupFilter
{
    public const string Path = "/login-probe";

    public const string Refused = Path + "/refused";

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        next(app);

        // Mapped as the features' endpoints are.
        app.UseEndpoints(endpoints =>
        {
            var routes = endpoints.MapWithLogin();
            routes.MapGet(Path, (ClaimsPrincipal user) => TypedResults.Text(user.FindFirstValue("sub")));
            routes.MapGet(Refused, IResult () => throw new ForbiddenException("只有主管可以做這個操作。"));
        });
    };
}

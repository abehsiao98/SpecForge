using System.Security.Claims;
using System.Text;
using {{PROJECT_NAMESPACE}}.Infrastructure.Settings;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Http;

// Every endpoint needs a valid token but those the contract opens to everyone (security: []), one the
// contract does not have too. The handler reads who it is from its ClaimsPrincipal.
internal static class Login
{
    public static IServiceCollection AddLogin(this IServiceCollection services)
    {
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        services.AddAuthorization();
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<AppSettings>, IHostEnvironment>((jwt, settings, environment) =>
            {
                var key = settings.Value.JwtKey ?? (environment.IsDevelopment() ? AppSettings.DevelopmentJwtKey : null);
                // The claims keep the names the token gives them, and a refusal does not say why.
                jwt.MapInboundClaims = false;
                jwt.IncludeErrorDetails = false;
                jwt.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                    // Without a key no token is valid.
                    IssuerSigningKey = key is null ? null : new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key)),
                    ValidIssuer = AppSettings.JwtParty,
                    ValidAudience = AppSettings.JwtParty,
                    ClockSkew = TimeSpan.Zero,
                };
                jwt.Events = new JwtBearerEvents
                {
                    OnTokenValidated = static context =>
                    {
                        if (context.Principal?.FindFirst("sub") is not { ValueType: ClaimValueTypes.String, Value.Length: > 0 })
                        {
                            context.Fail("The token names no user.");
                        }

                        return Task.CompletedTask;
                    },
                };
            });
        return services;
    }

    public static RouteGroupBuilder MapWithLogin(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("");
        ((IEndpointConventionBuilder)group).Finally(static endpoint =>
        {
            var methods = endpoint.Metadata.OfType<IHttpMethodMetadata>().LastOrDefault()?.HttpMethods ?? [];
            var isPublic = endpoint is RouteEndpointBuilder { RoutePattern: var pattern }
                && methods.Count > 0
                && methods.All(method => Contract.IsPublic(method, pattern));
            endpoint.Metadata.Add(isPublic ? new AllowAnonymousAttribute() : new AuthorizeAttribute());
        });
        return group;
    }
}

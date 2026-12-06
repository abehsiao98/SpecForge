using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Auth;

/// <summary>
/// Configures JWT Bearer: validates HS256 token (issuer, audience, lifetime, signing key)
/// from Authorization header, with fallback to httpOnly "token" cookie via OnMessageReceived.
/// </summary>
public static class JwtConfig
{
    public static void ConfigureJwtBearer(
        JwtBearerOptions options,
        string jwtSecret,
        IConfiguration configuration)
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = configuration["JWT_ISSUER"] ?? "{{PROJECT_NAME}}-api",
            ValidAudience = configuration["JWT_AUDIENCE"] ?? "{{PROJECT_NAME}}-client",
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret)),
            ClockSkew = TimeSpan.FromSeconds(30),
        };

        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                if (string.IsNullOrEmpty(context.Token) && context.Request.Cookies.TryGetValue("token", out var cookieToken))
                {
                    context.Token = cookieToken;
                }
                return Task.CompletedTask;
            },
        };
    }
}

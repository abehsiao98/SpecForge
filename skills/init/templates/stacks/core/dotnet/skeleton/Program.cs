using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;
using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;
using Microsoft.EntityFrameworkCore;
using System.Threading.RateLimiting;
using System.Globalization;
using Microsoft.AspNetCore.Mvc;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<AppExceptionHandler>();

builder.Services.AddDbContext<AppDbContext>((sp, options) =>
{
    var config = sp.GetRequiredService<IConfiguration>();
    var connectionString = config.GetConnectionString("DefaultConnection")
        ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is required");
    options.UseNpgsql(connectionString);
});

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddValidation(); // .NET 10 built-in minimal-API validation (source-gen wired via <InterceptorsNamespaces> in the csproj)

// ── CORS ──
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins(builder.Configuration["CORS_ORIGIN"] ?? "http://localhost:3000")
            .WithHeaders("Content-Type")
            .WithMethods("GET", "POST", "PUT", "DELETE", "PATCH")
            .SetPreflightMaxAge(TimeSpan.FromHours(24));
    });
});

// ── Body Size Limit ──
builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize =
        builder.Configuration.GetValue("Security:BodyLimit:MaxSize", 1_048_576);
});

// ── Rate Limiting ──
// §0 Tier 1 bakes the *mechanism* + the 429→ProblemDetails rejection path; the partition key and
// real thresholds are Tier 2 (app/deployment). The baked default is a single COARSE PER-INSTANCE
// cap — deliberately NOT per-IP: it never reads RemoteIpAddress, so behind the assumed
// TLS-terminating proxy it can't collapse to one shared bucket and self-DoS. It's a conservative
// per-instance ceiling, not per-user fairness — PermitLimit is a placeholder, tune it per app.
// For real per-IP limiting, first make the real client IP visible: configure ForwardedHeaders with
// KnownProxies/KnownNetworks (else X-Forwarded-For is spoofable), call app.UseForwardedHeaders()
// before UseRateLimiter, then partition by httpContext.Connection.RemoteIpAddress.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(_ =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: "instance",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 100,
                Window = TimeSpan.FromMinutes(1),
            }));

    // §139: every error — including a 429 — must be RFC 9457 ProblemDetails, consistent across
    // boundaries. The limiter short-circuits without throwing, so it never reaches
    // AppExceptionHandler; write the body here via the registered IProblemDetailsService.
    options.OnRejected = async (context, _) =>
    {
        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
        {
            context.HttpContext.Response.Headers.RetryAfter =
                Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
        }

        var problemDetails = context.HttpContext.RequestServices.GetRequiredService<IProblemDetailsService>();
        await problemDetails.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context.HttpContext,
            ProblemDetails = new ProblemDetails
            {
                Status = StatusCodes.Status429TooManyRequests,
                Title = "Too Many Requests",
                Detail = "Rate limit exceeded. Retry later.",
            },
        });
    };
});

var app = builder.Build();

// ── Middleware Pipeline ──
app.UseExceptionHandler();

// TLS termination + HTTP→HTTPS redirect are assumed handled upstream (ingress/proxy/CDN), so
// UseHttpsRedirection is intentionally omitted. If you expose Kestrel directly, add
// app.UseHttpsRedirection() together with ForwardedHeaders (X-Forwarded-Proto).
if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}

app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    context.Response.Headers["X-XSS-Protection"] = "0";
    context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    context.Response.Headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
    context.Response.Headers["X-Permitted-Cross-Domain-Policies"] = "none";
    // core is a pure JSON API — lock the response CSP down. If an endpoint ever serves HTML
    // (e.g. a dev-only API explorer), give THAT endpoint its own relaxed CSP; don't inherit this.
    context.Response.Headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'";
    await next();
});

app.UseCors();

app.UseRateLimiter();

// Health probes are hit frequently by orchestrators/load balancers and share the global cap, so
// exempt them — a 429 on /health would otherwise read as "unhealthy" and trigger restarts.
app.MapGet("/health", () => Results.Ok(new { status = "ok" })).DisableRateLimiting();

app.MapEndpointModules();

app.Run();

public partial class Program { }

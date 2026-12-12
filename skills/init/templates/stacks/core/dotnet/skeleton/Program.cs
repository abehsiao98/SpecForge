using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;
using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;
using Microsoft.EntityFrameworkCore;
using System.Threading.RateLimiting;
using System.Globalization;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails(options =>
{
    options.CustomizeProblemDetails = context =>
    {
        var problem = context.ProblemDetails;
        // The contract's ProblemDetails requires `type`; .NET's built-in defaults have none for 413/429.
        problem.Type ??= problem.Status switch
        {
            StatusCodes.Status413PayloadTooLarge => "https://tools.ietf.org/html/rfc9110#section-15.5.14",
            StatusCodes.Status429TooManyRequests => "https://tools.ietf.org/html/rfc6585#section-4",
            _ => "about:blank",
        };
        // `errors` keys are the contract's field names (JSON camelCase), not C# property names.
        if (problem is HttpValidationProblemDetails validation)
        {
            var renamed = validation.Errors.ToDictionary(
                e => string.Join('.', e.Key.Split('.').Select(JsonNamingPolicy.CamelCase.ConvertName)),
                e => e.Value,
                StringComparer.Ordinal);
            validation.Errors.Clear();
            foreach (var (key, messages) in renamed)
            {
                validation.Errors[key] = messages;
            }
        }
    };
});
builder.Services.AddExceptionHandler<AppExceptionHandler>();

// security.md §1: the dev connection string lives only in appsettings.Development.json.
if (!builder.Environment.IsDevelopment()
    && string.IsNullOrWhiteSpace(builder.Configuration.GetConnectionString("DefaultConnection")))
{
    throw new InvalidOperationException(
        "ConnectionStrings:DefaultConnection must be set outside Development (security.md §1).");
}

builder.Services.AddDbContext<AppDbContext>((sp, options) =>
{
    var config = sp.GetRequiredService<IConfiguration>();
    var connectionString = config.GetConnectionString("DefaultConnection")
        ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is required");
    options.UseNpgsql(connectionString);
});

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddValidation(); // .NET 10 built-in minimal-API validation (source-gen wired via <InterceptorsNamespaces> in the csproj)

// ── HSTS ── security.md §3 value; the default (30 days, no subdomains) is weaker. Sent only on HTTPS.
builder.Services.AddHsts(options =>
{
    options.MaxAge = TimeSpan.FromDays(365);
    options.IncludeSubDomains = true;
});

// ── CORS ──
// A named origin only (security.md §4): "*" would let any site call the API, so refuse to start.
var corsOrigin = builder.Configuration["CORS_ORIGIN"] ?? "http://localhost:3000";
if (corsOrigin.Contains('*', StringComparison.Ordinal))
{
    throw new InvalidOperationException(
        "CORS_ORIGIN must name an origin; \"*\" is not allowed (security.md §4).");
}

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins(corsOrigin)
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

// Errors that leave no body (unknown route 404, malformed JSON 400, wrong Content-Type 415, body over
// the limit 413) get the same RFC 9457 ProblemDetails body as every other error.
app.UseStatusCodePages();

// TLS termination + HTTP→HTTPS redirect are assumed handled upstream (ingress/proxy/CDN), so
// UseHttpsRedirection is intentionally omitted. If you expose Kestrel directly, add
// app.UseHttpsRedirection() together with ForwardedHeaders (X-Forwarded-Proto).
if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}

app.Use(async (context, next) =>
{
    // Set when the response starts, not now: UseExceptionHandler clears the response before writing
    // its ProblemDetails, which would otherwise strip these from every exception-mapped 4xx/5xx.
    // UseHsts (above) has already decided whether this response gets HSTS; keep that decision too.
    var hsts = context.Response.Headers.StrictTransportSecurity;
    context.Response.OnStarting(() =>
    {
        var headers = context.Response.Headers;
        if (hsts.Count > 0)
        {
            headers.StrictTransportSecurity = hsts;
        }

        headers["X-Content-Type-Options"] = "nosniff";
        headers["X-Frame-Options"] = "DENY";
        headers["X-XSS-Protection"] = "0";
        headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
        headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
        headers["X-Permitted-Cross-Domain-Policies"] = "none";
        // core is a pure JSON API — lock the response CSP down. If an endpoint ever serves HTML
        // (e.g. a dev-only API explorer), give THAT endpoint its own relaxed CSP; don't inherit this.
        headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'";
        return Task.CompletedTask;
    });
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

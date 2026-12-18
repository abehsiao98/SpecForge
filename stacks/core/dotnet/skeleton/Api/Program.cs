using System.Diagnostics;
using System.Globalization;
using System.Threading.RateLimiting;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;
using {{PROJECT_NAMESPACE}}.Infrastructure.Observability;
using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;
using Microsoft.AspNetCore.Http.Timeouts;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Health = {{PROJECT_NAMESPACE}}.Generated.Health;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = ProblemShape.Apply);
builder.Services.AddExceptionHandler<AppExceptionHandler>();
builder.Services.AddEndpointModules();

// A client cannot pick the trace id: hosting starts every request's trace afresh (RequestLog).
builder.Services.AddSingleton<DistributedContextPropagator, IgnoreIncomingTraceContext>();

// After 30 seconds a request's CancellationToken fires and it answers 504 ProblemDetails: an endpoint
// stops then only where it passes the token on (EF Core's queries do).
builder.Services.AddRequestTimeouts(options =>
    options.DefaultPolicy = new RequestTimeoutPolicy { Timeout = TimeSpan.FromSeconds(30) });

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
builder.Services.AddSingleton<ReadinessCheck>();
builder.Services.AddValidation();

// security.md §3: the default HSTS (30 days, no subdomains) is weaker.
builder.Services.AddHsts(options =>
{
    options.MaxAge = TimeSpan.FromDays(365);
    options.IncludeSubDomains = true;
});

var corsOrigin = builder.Configuration["CORS_ORIGIN"] ?? "http://localhost:3000";
if (string.IsNullOrWhiteSpace(corsOrigin) || corsOrigin.Contains('*', StringComparison.Ordinal))
{
    throw new InvalidOperationException(
        "CORS_ORIGIN must name an origin; empty and \"*\" are not allowed (security.md §4).");
}

builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy =>
        policy.WithOrigins(corsOrigin)
            .WithHeaders("Content-Type")
            .WithMethods("GET", "POST", "PUT", "DELETE", "PATCH")
            .SetPreflightMaxAge(TimeSpan.FromHours(24))));

var bodyLimit = builder.Configuration.GetValue("Security:BodyLimit:MaxSize", 1_048_576L);
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = bodyLimit);

var rateLimit = builder.Configuration.GetValue("RATE_LIMIT_PER_SECOND", 100);
if (rateLimit < 1)
{
    throw new InvalidOperationException("RATE_LIMIT_PER_SECOND must be a whole number above 0.");
}

// One window for the whole instance, not per IP: behind a proxy every client shares the proxy's IP.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(_ =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: "instance",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = rateLimit,
                Window = TimeSpan.FromSeconds(1),
            }));

    // The limiter rejects without throwing, so no exception handler writes this 429's ProblemDetails.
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
            },
        });
    };
});

var app = builder.Build();

// So `just dev` and the tests, whose host is Development too, run the current schema. EF Core
// refuses to migrate a model changed without a migration.
if (app.Environment.IsDevelopment())
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
}

// Outermost, so its log line has the final status, the exception handler's 500 included.
app.UseMiddleware<RequestLog>();

app.UseExceptionHandler();

// Errors that leave no body (unknown route, malformed JSON, 415, 413, 504) get a ProblemDetails body too.
app.UseStatusCodePages();

// No UseHttpsRedirection: TLS ends at the proxy in front of the app.
if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}

app.Use(async (context, next) =>
{
    // Set on start: UseExceptionHandler clears headers (UseHsts's too) before its ProblemDetails.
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
        // A pure JSON API: an endpoint that serves HTML needs its own CSP.
        headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'";
        // Nothing is cached unless the endpoint says so (security.md §3).
        if (headers.CacheControl.Count == 0)
        {
            headers.CacheControl = "no-store";
        }

        return Task.CompletedTask;
    });
    await next();
});

app.UseCors();

app.UseRateLimiter();

// Kestrel limits only a body that is read, and the test server none: check the declared size here.
app.Use(async (context, next) =>
{
    if (context.Request.ContentLength > bodyLimit)
    {
        // Close instead of draining the oversized upload.
        context.Response.Headers.Connection = "close";
        context.Response.StatusCode = StatusCodes.Status413PayloadTooLarge;
        return;
    }

    await next();
});

app.UseRequestTimeouts();

// Not limited: a 429 would read as down and take the instance out of service. Not logged either
// (RequestLog): a probe every few seconds would bury the rest.
app.MapGet("/health", () => Results.Ok(new Health { Status = "ok" })).DisableRateLimiting();
app.MapGet("/health/ready", async (ReadinessCheck readiness) =>
        await readiness.IsReadyAsync()
            ? Results.Ok(new Health { Status = "ok" })
            : Results.Problem(statusCode: StatusCodes.Status503ServiceUnavailable))
    .DisableRateLimiting();

app.MapEndpointModules();

app.Run();

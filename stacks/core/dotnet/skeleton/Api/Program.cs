using System.Diagnostics;
using System.Globalization;
using System.Threading.RateLimiting;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;
using {{PROJECT_NAMESPACE}}.Infrastructure.Observability;
using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;
using {{PROJECT_NAMESPACE}}.Infrastructure.Settings;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.AspNetCore.Http.Timeouts;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Health = {{PROJECT_NAMESPACE}}.Generated.Health;

var builder = WebApplication.CreateBuilder(args);

// Read after Build(), so the tests can set any of them; a wrong one stops the app when it starts.
builder.Services.AddOptions<AppSettings>()
    .Bind(builder.Configuration)
    .ValidateDataAnnotations()
    .ValidateOnStart();

builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = ProblemShape.Apply);
builder.Services.AddExceptionHandler<AppExceptionHandler>();
builder.Services.AddEndpointModules();

// A client cannot pick the trace id: hosting starts every request's trace afresh (RequestLog).
builder.Services.AddSingleton<DistributedContextPropagator, IgnoreIncomingTraceContext>();

// After 30 seconds a request's CancellationToken fires and it answers 504 ProblemDetails: an endpoint
// stops then only where it passes the token on (EF Core's queries do).
builder.Services.AddRequestTimeouts(options =>
    options.DefaultPolicy = new RequestTimeoutPolicy { Timeout = TimeSpan.FromSeconds(30) });

builder.Services.AddSingleton<RowStamps>();
builder.Services.AddDbContext<AppDbContext>((sp, options) =>
    options.UseNpgsql(sp.GetRequiredService<IOptions<AppSettings>>().Value.ConnectionString)
        .UseSnakeCaseNamingConvention()
        .AddInterceptors(sp.GetRequiredService<RowStamps>()));

// The only clock: every other way to read the time is banned (BannedSymbols.txt), so the tests can
// set this one.
builder.Services.AddSingleton<TimeProvider, SystemClock>();
builder.Services.AddSingleton<ReadinessCheck>();
builder.Services.AddValidation();

// security.md §3: the default HSTS (30 days, no subdomains) is weaker.
builder.Services.AddHsts(options =>
{
    options.MaxAge = TimeSpan.FromDays(365);
    options.IncludeSubDomains = true;
});

builder.Services.AddCors();
builder.Services.AddOptions<CorsOptions>().Configure<IOptions<AppSettings>>((cors, settings) =>
    cors.AddDefaultPolicy(policy =>
        policy.WithOrigins(settings.Value.CorsOrigin)
            .WithHeaders("Content-Type")
            .WithMethods("GET", "POST", "PUT", "DELETE", "PATCH")
            .SetPreflightMaxAge(TimeSpan.FromHours(24))));

builder.Services.AddOptions<KestrelServerOptions>().Configure<IOptions<AppSettings>>((kestrel, settings) =>
    kestrel.Limits.MaxRequestBodySize = settings.Value.BodyLimitBytes);

// One window for the whole instance, not per IP: behind a proxy every client shares the proxy's IP.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: "instance",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = context.RequestServices.GetRequiredService<IOptions<AppSettings>>().Value.RateLimitPerSecond,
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
var settings = app.Services.GetRequiredService<IOptions<AppSettings>>().Value;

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
    if (context.Request.ContentLength > settings.BodyLimitBytes)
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

// TimeProvider's own members read the system clock.
file sealed class SystemClock : TimeProvider;

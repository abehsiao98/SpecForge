using System.Diagnostics;
using System.Globalization;
using System.Threading.RateLimiting;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;
using {{PROJECT_NAMESPACE}}.Infrastructure.Http;
using {{PROJECT_NAMESPACE}}.Infrastructure.Observability;
using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;
using {{PROJECT_NAMESPACE}}.Infrastructure.Settings;
using Microsoft.AspNetCore.Cors.Infrastructure;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Http.Timeouts;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Health = {{PROJECT_NAMESPACE}}.Generated.Health;
using HealthStatus = {{PROJECT_NAMESPACE}}.Generated.HealthStatus;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOptions<AppSettings>()
    .Bind(builder.Configuration)
    .ValidateDataAnnotations()
    .ValidateOnStart();

builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = ProblemShape.Apply);
builder.Services.AddExceptionHandler<AppExceptionHandler>();
builder.Services.ConfigureHttpJsonOptions(options => ContractJson.Configure(options.SerializerOptions));

// Outside Development a request minimal API cannot read is a bare 400: as an exception, it gets its ProblemDetails.
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = true);
builder.Services.AddEndpointModules();

builder.Services.AddSingleton<DistributedContextPropagator, IgnoreIncomingTraceContext>();

builder.Services.AddLogin();

builder.Services.AddRequestTimeouts();
builder.Services.AddOptions<RequestTimeoutOptions>().Configure<IOptions<AppSettings>>((timeouts, settings) =>
    timeouts.DefaultPolicy = new RequestTimeoutPolicy { Timeout = TimeSpan.FromSeconds(settings.Value.RequestTimeoutSeconds) });

builder.Services.AddSingleton<RowStamps>();
builder.Services.AddDbContext<AppDbContext>((sp, options) =>
    options.UseNpgsql(sp.GetRequiredService<IOptions<AppSettings>>().Value.PooledConnectionString)
        .UseSnakeCaseNamingConvention()
        .AddInterceptors(sp.GetRequiredService<RowStamps>()));

builder.Services.AddSingleton<TimeProvider, SystemClock>();
builder.Services.AddSingleton<ReadinessCheck>();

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
            .WithHeaders("Authorization", "Content-Type")
            .WithMethods("GET", "POST", "PUT", "DELETE")
            .SetPreflightMaxAge(TimeSpan.FromHours(24))));

builder.Services.AddOptions<KestrelServerOptions>().Configure<IOptions<AppSettings>>((kestrel, settings) =>
{
    kestrel.AddServerHeader = false;
    kestrel.Limits.MaxRequestBodySize = settings.Value.BodyLimitBytes;
});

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

if (!app.Environment.IsDevelopment() && settings.JwtKey == AppSettings.DevelopmentJwtKey)
{
    throw new InvalidOperationException("JWT_KEY must not be the development key outside Development (security.md §1).");
}

// So `just dev` and the tests (Development too) run the current schema.
if (app.Environment.IsDevelopment())
{
    await using var scope = app.Services.CreateAsyncScope();
    var database = scope.ServiceProvider.GetRequiredService<AppDbContext>().Database;
    // EF Core refuses to apply no migration at all, which is right only once there is a table.
    if (database.GetMigrations().Any() || database.HasPendingModelChanges())
    {
        await database.MigrateAsync();
    }
}

// Outermost, so its log line has the final status, the exception handler's 500 included.
app.UseMiddleware<RequestLog>();

// Every answer is JSON. Asked for anything else, ASP.NET Core writes no ProblemDetails, and a 404 ends as a 500.
app.Use((context, next) =>
{
    context.Request.Headers.Accept = default;
    return next(context);
});

app.UseExceptionHandler();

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

// Before the contract's check, which would tell a stranger what the input lacks.
app.UseAuthentication();
app.UseAuthorization();

app.UseMiddleware<ContractRequests>();

var routes = app.MapWithLogin();

// Not rate limited: a 429 would read as down and take the instance out of service.
routes.MapGet("/health", () => TypedResults.Ok(new Health { Status = HealthStatus.Ok })).DisableRateLimiting();
routes.MapGet("/health/ready", async Task<Results<Ok<Health>, ProblemHttpResult>> (ReadinessCheck readiness) =>
        await readiness.IsReadyAsync()
            ? TypedResults.Ok(new Health { Status = HealthStatus.Ok })
            : TypedResults.Problem(statusCode: StatusCodes.Status503ServiceUnavailable))
    .DisableRateLimiting();

routes.MapEndpointModules();

await app.RunAsync();

file sealed class SystemClock : TimeProvider;

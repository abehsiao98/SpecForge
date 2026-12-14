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
        // RFC 9110's name for 413, as the type above names it; .NET still says "Payload Too Large".
        if (problem.Status == StatusCodes.Status413PayloadTooLarge)
        {
            problem.Title = "Content Too Large";
        }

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
builder.Services.AddEndpointModules();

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
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins(corsOrigin)
            .WithHeaders("Content-Type")
            .WithMethods("GET", "POST", "PUT", "DELETE", "PATCH")
            .SetPreflightMaxAge(TimeSpan.FromHours(24));
    });
});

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
                Detail = "Rate limit exceeded. Retry later.",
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

app.UseExceptionHandler();

// Errors that leave no body (unknown route, malformed JSON, 415, 413) get a ProblemDetails body too.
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

// Not limited: a 429 on /health would read as unhealthy and trigger restarts.
app.MapGet("/health", () => Results.Ok(new { status = "ok" })).DisableRateLimiting();

app.MapEndpointModules();

app.Run();

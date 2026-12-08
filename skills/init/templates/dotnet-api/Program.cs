using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;
using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;
using Microsoft.EntityFrameworkCore;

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
builder.Services.AddValidation();

// ── CORS ──
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins(builder.Configuration["CORS_ORIGIN"] ?? "http://localhost:3000")
            .AllowCredentials()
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

var app = builder.Build();

// ── Middleware Pipeline ──
app.UseExceptionHandler();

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
    await next();
});

app.UseCors();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.MapEndpointModules();

app.Run();

public partial class Program { }

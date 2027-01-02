using System.ComponentModel.DataAnnotations;
using Npgsql;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Settings;

internal sealed class AppSettings : IValidatableObject
{
    // A project constant, not a setting: the web's is the same one.
    public const string BusinessTimeZone = "{{BUSINESS_TIME_ZONE}}";

    // Signs the tests' tokens. Anyone can read it here, so production refuses it.
    public const string DevelopmentJwtKey = "dev-only-jwt-key-never-in-production";

    // Who issues the tokens, and for whom. The real login brings its own.
    public const string JwtParty = "{{PROJECT_NAME}}";

    private const string CorsOriginMessage =
        "CORS_ORIGIN must name an origin; empty and \"*\" are not allowed (security.md §4).";

    // Development's is in appsettings.Development.json; elsewhere it comes from the environment (security.md §1).
    [ConfigurationKeyName("ConnectionStrings:DefaultConnection")]
    [Required(ErrorMessage = "ConnectionStrings__DefaultConnection must be set (security.md §1).")]
    public string ConnectionString { get; init; } = "";

    // Npgsql's own is 100, all that PostgreSQL takes by default: one core would leave none for anything else, and
    // that many queries at once are slower.
    [ConfigurationKeyName("DATABASE_POOL_MAX")]
    [Range(1, int.MaxValue, ErrorMessage = "DATABASE_POOL_MAX must be a whole number above 0.")]
    public int DatabasePoolMax { get; init; } = 10;

    public string PooledConnectionString =>
        new NpgsqlConnectionStringBuilder(ConnectionString) { MaxPoolSize = DatabasePoolMax }.ConnectionString;

    // Without one no token is valid; in Development it is the key above.
    [ConfigurationKeyName("JWT_KEY")]
    [MinLength(32, ErrorMessage = "JWT_KEY must be at least 32 characters: HS256 takes no shorter key.")]
    public string? JwtKey { get; init; }

    [ConfigurationKeyName("CORS_ORIGIN")]
    [Required(ErrorMessage = CorsOriginMessage)]
    [RegularExpression(@"^[^*]+$", ErrorMessage = CorsOriginMessage)]
    public string CorsOrigin { get; init; } = "http://localhost:3000";

    [ConfigurationKeyName("BODY_LIMIT_BYTES")]
    [Range(1, 1_073_741_824, ErrorMessage = "BODY_LIMIT_BYTES must be a whole number from 1 to 1073741824 (1 GB).")]
    public long BodyLimitBytes { get; init; } = 1_048_576;

    [ConfigurationKeyName("RATE_LIMIT_PER_SECOND")]
    [Range(1, int.MaxValue, ErrorMessage = "RATE_LIMIT_PER_SECOND must be a whole number above 0.")]
    public int RateLimitPerSecond { get; init; } = 100;

    // At most a day: past .NET's timer limit (about 49 days) every request would fail.
    [ConfigurationKeyName("REQUEST_TIMEOUT_SECONDS")]
    [Range(1, 86_400, ErrorMessage = "REQUEST_TIMEOUT_SECONDS must be a whole number from 1 to 86400 (a day).")]
    public int RequestTimeoutSeconds { get; init; } = 30;

    // Checked here, so the app stops when it starts.
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        // A container image may lack the zone's data.
        if (!TimeZoneInfo.TryFindSystemTimeZoneById(BusinessTimeZone, out _))
        {
            yield return new ValidationResult(
                $"Time zone {BusinessTimeZone} is not on this machine: install its time zone data (tzdata).",
                [nameof(BusinessTimeZone)]);
        }

        // One would be overruled without a word, the other fail every request.
        var database = new NpgsqlConnectionStringBuilder(ConnectionString);
        if (database.MaxPoolSize != new NpgsqlConnectionStringBuilder().MaxPoolSize || database.MinPoolSize > DatabasePoolMax)
        {
            yield return new ValidationResult(
                "Set the most database connections with DATABASE_POOL_MAX, not Maximum Pool Size, and Minimum Pool Size no higher than it.",
                [nameof(ConnectionString)]);
        }
    }
}

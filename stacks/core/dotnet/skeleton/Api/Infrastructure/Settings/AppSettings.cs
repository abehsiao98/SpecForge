using System.ComponentModel.DataAnnotations;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Settings;

// Every setting the app reads, under its environment variable's name. Checked when the app starts: a
// wrong one stops it with the reason. Business code takes IOptions<AppSettings>; only Program.cs reads
// the configuration (BannedSymbols.txt, SettingsTests).
public sealed class AppSettings : IValidatableObject
{
    // The business's time zone (techstack.md): a project constant, not a setting, and the web's is the
    // same one.
    public const string BusinessTimeZone = "{{BUSINESS_TIME_ZONE}}";

    private const string CorsOriginMessage =
        "CORS_ORIGIN must name an origin; empty and \"*\" are not allowed (security.md §4).";

    // Development's is in appsettings.Development.json; elsewhere it comes from the environment (security.md §1).
    [ConfigurationKeyName("ConnectionStrings:DefaultConnection")]
    [Required(ErrorMessage = "ConnectionStrings__DefaultConnection must be set (security.md §1).")]
    public string ConnectionString { get; init; } = "";

    [ConfigurationKeyName("CORS_ORIGIN")]
    [Required(ErrorMessage = CorsOriginMessage)]
    [RegularExpression(@"^[^*]+$", ErrorMessage = CorsOriginMessage)]
    public string CorsOrigin { get; init; } = "http://localhost:3000";

    [ConfigurationKeyName("BODY_LIMIT_BYTES")]
    [Range(1, long.MaxValue, ErrorMessage = "BODY_LIMIT_BYTES must be a whole number above 0.")]
    public long BodyLimitBytes { get; init; } = 1_048_576;

    [ConfigurationKeyName("RATE_LIMIT_PER_SECOND")]
    [Range(1, int.MaxValue, ErrorMessage = "RATE_LIMIT_PER_SECOND must be a whole number above 0.")]
    public int RateLimitPerSecond { get; init; } = 100;

    // BusinessTime reads the zone from the machine's time zone data, which a container image may lack:
    // checked here, so the app stops when it starts and not at the first request that needs the date.
    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext) =>
        TimeZoneInfo.TryFindSystemTimeZoneById(BusinessTimeZone, out _)
            ? []
            : [new ValidationResult(
                $"Time zone {BusinessTimeZone} is not on this machine: install its time zone data (tzdata).",
                [nameof(BusinessTimeZone)])];
}

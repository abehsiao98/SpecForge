using {{PROJECT_NAMESPACE}}.Infrastructure.Settings;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Time;

internal static class BusinessTime
{
    public static readonly TimeZoneInfo Zone = TimeZoneInfo.FindSystemTimeZoneById(AppSettings.BusinessTimeZone);

    public static DateOnly GetBusinessToday(this TimeProvider time)
    {
        var now = TimeZoneInfo.ConvertTime(time.GetUtcNow(), Zone);
        return new DateOnly(now.Year, now.Month, now.Day);
    }
}

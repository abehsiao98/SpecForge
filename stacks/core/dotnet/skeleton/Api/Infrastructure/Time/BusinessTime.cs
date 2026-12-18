using {{PROJECT_NAMESPACE}}.Infrastructure.Settings;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Time;

public static class BusinessTime
{
    public static readonly TimeZoneInfo Zone = TimeZoneInfo.FindSystemTimeZoneById(AppSettings.BusinessTimeZone);

    public static DateOnly GetBusinessToday(this TimeProvider time)
    {
        ArgumentNullException.ThrowIfNull(time);
        return DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(time.GetUtcNow(), Zone).DateTime);
    }
}

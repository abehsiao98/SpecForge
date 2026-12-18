using System.Globalization;
using {{PROJECT_NAMESPACE}}.Infrastructure.Time;
using Reqnroll;

namespace {{PROJECT_NAMESPACE}}.Tests.Fixtures;

[Binding]
public sealed class ClockSteps(AppFactory factory)
{
    // That minute in the business time zone. Any keyword: a scenario may also move the clock in a When.
    [StepDefinition(@"^現在時間是 ""(\d{4}-\d{2}-\d{2} \d{2}:\d{2})""$")]
    public void TheTimeIs(string local)
    {
        var time = DateTime.ParseExact(local, "yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture);
        var at = new DateTimeOffset(time, BusinessTime.Zone.GetUtcOffset(time));
        // In UTC, as the system clock gives it: FakeTimeProvider keeps the offset it is given, and code that
        // reads the UTC time's date would pass here and fail in production. AdjustTime, not SetUtcNow: a
        // scenario may also set an earlier time.
        factory.Clock.AdjustTime(at.ToUniversalTime());
    }
}

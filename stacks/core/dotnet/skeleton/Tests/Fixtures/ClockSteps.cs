using System.Globalization;
using {{PROJECT_NAMESPACE}}.Infrastructure.Time;
using Reqnroll;

namespace {{PROJECT_NAMESPACE}}.Tests.Fixtures;

[Binding]
public sealed class ClockSteps(AppFactory factory)
{
    [StepDefinition(@"^現在時間是 ""(\d{4}-\d{2}-\d{2} \d{2}:\d{2})""$")]
    public void TheTimeIs(string local)
    {
        var time = DateTime.ParseExact(local, "yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture);
        var at = new DateTimeOffset(time, BusinessTime.Zone.GetUtcOffset(time));
        // In UTC, as the system clock gives it: code that reads the UTC date must fail here too.
        factory.Clock.AdjustTime(at.ToUniversalTime());
    }
}

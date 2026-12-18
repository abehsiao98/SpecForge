using System.Globalization;
using {{PROJECT_NAMESPACE}}.Infrastructure.Time;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using Microsoft.Extensions.DependencyInjection;
using Reqnroll;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

// security.md G-8: never edit this class or specs/baseline/ to make a test pass.
[Binding]
public sealed class BusinessTodaySteps(AppFactory factory)
{
    // The app's own clock, so the step also checks that the scenario's time reaches the app.
    [Then(@"today's date in the business time zone should be ""([^""]*)""")]
    public void ThenTodaysDateShouldBe(string date)
    {
        var today = factory.Services.GetRequiredService<TimeProvider>().GetBusinessToday();
        Assert.Equal(date, today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture));
    }
}

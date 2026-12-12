using System.Net;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using Reqnroll;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

[Binding]
public sealed class HealthSteps(AppFactory factory, ResponseContext context)
{
    [Given(@"the server is running")]
    public void GivenTheServerIsRunning()
    {
        // No-op: AppFactory boots the server via WebApplicationFactory
    }

    // ""([^""]*)"", not ""(.*)"": a greedy group also matches a longer SecurityBaselineSteps sentence.
    [When(@"I send a GET request to ""([^""]*)""")]
    public async Task WhenISendAGetRequestTo(string path)
    {
        var client = factory.CreateClient();
        context.Response = await client.GetAsync(path);
        context.Body = await context.Response.Content.ReadAsStringAsync();
    }

    [Then(@"the response status should be (.*)")]
    public void ThenTheResponseStatusShouldBe(int statusCode)
    {
        var response = context.Response ?? throw new InvalidOperationException("No response captured");
        Assert.Equal((HttpStatusCode)statusCode, response.StatusCode);
    }

    [Then(@"the response body should contain ""([^""]*)""")]
    public void ThenTheResponseBodyShouldContain(string text)
    {
        Assert.Contains(text, context.Body);
    }
}

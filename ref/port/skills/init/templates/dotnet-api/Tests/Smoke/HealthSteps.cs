using System.Net;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using Reqnroll;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

/// <summary>
/// Smoke test step definitions for health endpoint validation.
/// </summary>
[Binding]
public sealed class HealthSteps(AppFactory factory)
{
    private HttpResponseMessage? _response;
    private string _body = string.Empty;

    [Given(@"the server is running")]
    public void GivenTheServerIsRunning()
    {
        // No-op: AppFactory boots the server via WebApplicationFactory
    }

    [When(@"I send a GET request to ""(.*)""")]
    public async Task WhenISendAGetRequestTo(string path)
    {
        var client = factory.CreateClient();
        _response = await client.GetAsync(path);
        _body = await _response.Content.ReadAsStringAsync();
    }

    [Then(@"the response status should be (.*)")]
    public void ThenTheResponseStatusShouldBe(int statusCode)
    {
        var response = _response ?? throw new InvalidOperationException("No response captured");
        Assert.Equal((HttpStatusCode)statusCode, response.StatusCode);
    }

    [Then(@"the response body should contain ""(.*)""")]
    public void ThenTheResponseBodyShouldContain(string text)
    {
        Assert.Contains(text, _body);
    }
}

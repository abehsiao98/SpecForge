using System.Text.Json;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using Reqnroll;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

/// <summary>
/// Tier 1 smoke (security.md §0). Same sentences as the Hono core's security-baseline.steps.ts, so
/// SecurityBaseline.feature reads the same on every core. Do not edit this class or the feature to
/// make a test pass (security.md G-8): a red scenario means Program.cs regressed. "the server is
/// running", the plain GET and the status step live in HealthSteps.
/// </summary>
[Binding]
public sealed class SecurityBaselineSteps(AppFactory factory, ResponseContext context)
{
    [When(@"I send a GET request to ""([^""]*)"" from origin ""([^""]*)""")]
    public async Task WhenISendAGetRequestFromOrigin(string path, string origin)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, path);
        request.Headers.Add("Origin", origin);
        var client = factory.CreateClient();
        context.Response = await client.SendAsync(request);
        context.Body = await context.Response.Content.ReadAsStringAsync();
    }

    [Then(@"the response should carry these headers:")]
    public void ThenTheResponseShouldCarryTheseHeaders(DataTable table)
    {
        ArgumentNullException.ThrowIfNull(table);
        var response = context.Response ?? throw new InvalidOperationException("No response captured");
        foreach (var row in table.Rows)
        {
            AssertHeader(response, row["name"], row["value"]);
        }
    }

    [Then(@"the response should be a problem with type ""([^""]*)"" and title ""([^""]*)""")]
    public void ThenTheResponseShouldBeAProblem(string type, string title)
    {
        var response = context.Response ?? throw new InvalidOperationException("No response captured");
        // Media type only: the charset parameter differs between frameworks.
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var body = JsonDocument.Parse(context.Body);
        var root = body.RootElement;
        Assert.Equal(type, root.GetProperty("type").GetString());
        Assert.Equal(title, root.GetProperty("title").GetString());
        Assert.Equal((int)response.StatusCode, root.GetProperty("status").GetInt32());
    }

    [Then(@"the response header ""([^""]*)"" should be ""([^""]*)""")]
    public void ThenTheResponseHeaderShouldBe(string name, string value)
    {
        var response = context.Response ?? throw new InvalidOperationException("No response captured");
        AssertHeader(response, name, value);
    }

    [Then(@"the response should not have the header ""([^""]*)""")]
    public void ThenTheResponseShouldNotHaveTheHeader(string name)
    {
        var response = context.Response ?? throw new InvalidOperationException("No response captured");
        var actual = HeaderValue(response, name);
        Assert.True(actual is null, $"Expected no {name} header, got \"{actual}\"");
    }

    private static void AssertHeader(HttpResponseMessage response, string name, string expected)
    {
        var actual = HeaderValue(response, name);
        Assert.True(actual == expected, $"Header {name}: expected \"{expected}\", got \"{actual ?? "(none)"}\"");
    }

    // Response headers and content headers (Content-Type, …) live in separate collections; a header
    // sent as one comma-separated line may come back as several values, so join them again.
    private static string? HeaderValue(HttpResponseMessage response, string name) =>
        response.Headers.TryGetValues(name, out var values) || response.Content.Headers.TryGetValues(name, out values)
            ? string.Join(", ", values)
            : null;
}

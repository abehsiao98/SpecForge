using System.Net.Http.Headers;
using System.Text.Json;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using Reqnroll;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

// security.md G-8: never edit this class or specs/baseline/ to make a test pass.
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

    [When(@"I send a POST request to ""([^""]*)"" with a body of (\d+) bytes")]
    public async Task WhenISendAPostRequestWithABodyOf(string path, int size)
    {
        using var content = new ByteArrayContent(new byte[size]);
        content.Headers.ContentType = new MediaTypeHeaderValue("application/octet-stream");
        content.Headers.ContentLength = size;
        var client = factory.CreateClient();
        context.Response = await client.PostAsync(path, content);
        context.Body = await context.Response.Content.ReadAsStringAsync();
    }

    [Then(@"the response should carry these headers:")]
    public void ThenTheResponseShouldCarryTheseHeaders(DataTable table)
    {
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

    // Content headers live in their own collection, and a comma-joined header may come back split.
    private static string? HeaderValue(HttpResponseMessage response, string name) =>
        response.Headers.TryGetValues(name, out var values) || response.Content.Headers.TryGetValues(name, out values)
            ? string.Join(", ", values)
            : null;
}

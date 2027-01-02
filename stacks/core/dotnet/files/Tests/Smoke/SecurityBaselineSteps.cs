using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.RegularExpressions;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using Reqnroll;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

// security.md G-8: never edit this class or specs/baseline/ to make a test pass.
[Binding]
public sealed partial class SecurityBaselineSteps(AppFactory factory, ResponseContext context)
{
    [GeneratedRegex("^(?!0{32})[0-9a-f]{32}$")]
    private static partial Regex TraceId();

    [When(@"I send a GET request to ""([^""]*)"" with the trace id ""([^""]*)"" in a traceparent header")]
    public async Task WhenISendAGetRequestWithATraceparent(string path, string traceId)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, path);
        request.Headers.Add("traceparent", $"00-{traceId}-b7ad6b7169203331-01");
        var client = factory.CreateClient();
        context.Response = await client.SendAsync(request);
        context.Body = await context.Response.Content.ReadAsStringAsync();
    }

    [When(@"I send a GET request to ""([^""]*)"" that accepts only ""([^""]*)""")]
    public async Task WhenISendAGetRequestThatAcceptsOnly(string path, string accept)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, path);
        request.Headers.Add("Accept", accept);
        var client = factory.CreateClient();
        context.Response = await client.SendAsync(request);
        context.Body = await context.Response.Content.ReadAsStringAsync();
    }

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
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        using var body = JsonDocument.Parse(context.Body);
        var root = body.RootElement;
        Assert.Equal(type, root.GetProperty("type").GetString());
        Assert.Equal(title, root.GetProperty("title").GetString());
        Assert.Equal((int)response.StatusCode, root.GetProperty("status").GetInt32());
        Assert.False(string.IsNullOrEmpty(root.GetProperty("detail").GetString()), "A detail for the user");
        var traceId = root.GetProperty("traceId").GetString() ?? string.Empty;
        Assert.Matches(TraceId(), traceId);
        Assert.Equal(HeaderValue(response, "X-Request-Id"), traceId);
    }

    [Then(@"the problem detail should be ""([^""]*)""")]
    public void ThenTheProblemDetailShouldBe(string detail)
    {
        using var body = JsonDocument.Parse(context.Body);
        Assert.Equal(detail, body.RootElement.GetProperty("detail").GetString());
    }

    [Then(@"the response header ""([^""]*)"" should be a trace id")]
    public void ThenTheResponseHeaderShouldBeATraceId(string name)
    {
        var response = context.Response ?? throw new InvalidOperationException("No response captured");
        Assert.Matches(TraceId(), HeaderValue(response, name) ?? "(none)");
    }

    [Then(@"the response header ""([^""]*)"" should not be ""([^""]*)""")]
    public void ThenTheResponseHeaderShouldNotBe(string name, string value)
    {
        var response = context.Response ?? throw new InvalidOperationException("No response captured");
        Assert.NotEqual(value, HeaderValue(response, name));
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

    private static string? HeaderValue(HttpResponseMessage response, string name) =>
        response.Headers.TryGetValues(name, out var values) || response.Content.Headers.TryGetValues(name, out values)
            ? string.Join(", ", values)
            : null;
}

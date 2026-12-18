using System.Net;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using {{PROJECT_NAMESPACE}}.Tests.Hooks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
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

    // Nothing listens on port 1: the connection is refused at once on Linux, after about 2 seconds on
    // Windows.
    private const string Unreachable = "Host=127.0.0.1;Port=1;Database=none;Username=none;Password=none";

    // The database goes away once the app has started: in Development it applies the migrations first.
    // Each scope builds its DbContext options anew, so the switch reaches the next one.
    [When(@"I send a GET request to ""([^""]*)"" while the database cannot be reached")]
    public async Task WhenISendAGetRequestWithoutTheDatabase(string path)
    {
        var reachable = true;
        await using var app = factory.WithWebHostBuilder(builder => builder.ConfigureServices(services =>
            services.AddDbContext<AppDbContext>(options =>
                options.UseNpgsql(reachable ? ContainerHooks.ConnectionString : Unreachable))));
        var client = app.CreateClient();
        reachable = false;
        context.Response = await client.GetAsync(new Uri(path, UriKind.Relative));
        context.Body = await context.Response.Content.ReadAsStringAsync();
    }

    [Then(@"the response status should be (.*)")]
    public void ThenTheResponseStatusShouldBe(int statusCode)
    {
        var response = context.Response ?? throw new InvalidOperationException("No response captured");
        Assert.Equal((HttpStatusCode)statusCode, response.StatusCode);
    }

    [Then(@"the response body should contain ""([^""]*)""")]
    public void ThenTheResponseBodyShouldContain(string text) => Assert.Contains(text, context.Body);
}

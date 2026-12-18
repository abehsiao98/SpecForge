using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using {{PROJECT_NAMESPACE}}.Tests.Hooks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using Reqnroll;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

// security.md G-8: never edit this class or specs/baseline/ to make a test pass.
[Binding]
public sealed class ConflictSteps(AppFactory factory, ResponseContext context)
{
    private const string Repeated = "repeated-value-4711";
    // Test hooks are exempt from the raw SQL ban (security.md G-7).
    private const string DropProbeSchema = "DROP SCHEMA IF EXISTS " + ConflictProbeContext.Schema + " CASCADE";
    private static readonly Guid MissingParent = Guid.Parse("00000000-0000-7000-8000-000000004711");
    private static readonly Guid Parent = Guid.Parse("00000000-0000-7000-8000-000000004712");
    private static readonly Guid Child = Guid.Parse("00000000-0000-7000-8000-000000004713");
    private WebApplicationFactory<Program>? _probeApp;

    [Given(@"a probe table whose unique index reports conflicts on the request field ""([^""]*)""")]
    public async Task GivenAProbeTable(string field)
    {
        Assert.Equal("code", field);
        // The app as it is, plus the probe's table and its endpoint.
        _probeApp = factory.WithWebHostBuilder(builder => builder.ConfigureServices(services =>
        {
            services.AddDbContext<ConflictProbeContext>(options => options.UseNpgsql(ContainerHooks.ConnectionString));
            services.AddTransient<IStartupFilter, ConflictProbeEndpoint>();
        }));
        using var scope = _probeApp.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ConflictProbeContext>();
        await db.Database.ExecuteSqlRawAsync(DropProbeSchema);
        await db.GetService<IRelationalDatabaseCreator>().CreateTablesAsync();
    }

    [When(@"I add two probe rows with the same code")]
    public async Task WhenIAddTwoProbeRowsWithTheSameCode()
    {
        using var first = await AddProbeRow(new { code = Repeated });
        Assert.Equal(HttpStatusCode.NoContent, first.StatusCode);
        context.Response = await AddProbeRow(new { code = Repeated });
        context.Body = await context.Response.Content.ReadAsStringAsync();
    }

    [When(@"I add a probe row whose parent does not exist")]
    public async Task WhenIAddAProbeRowWhoseParentDoesNotExist()
    {
        context.Response = await AddProbeRow(new { code = Repeated, parentId = MissingParent });
        context.Body = await context.Response.Content.ReadAsStringAsync();
    }

    [When(@"I remove a probe row that another probe row refers to")]
    public async Task WhenIRemoveAProbeRowThatAnotherProbeRowRefersTo()
    {
        using var parent = await AddProbeRow(new { id = Parent, code = Repeated });
        Assert.Equal(HttpStatusCode.NoContent, parent.StatusCode);
        using var child = await AddProbeRow(new { id = Child, code = "child-4711", parentId = Parent });
        Assert.Equal(HttpStatusCode.NoContent, child.StatusCode);
        var app = _probeApp ?? throw new InvalidOperationException("No probe table: the Given step did not run");
        context.Response = await app.CreateClient().DeleteAsync(new Uri($"{ConflictProbeEndpoint.Path}/{Parent}", UriKind.Relative));
        context.Body = await context.Response.Content.ReadAsStringAsync();
    }

    [Then(@"the problem should list the field ""([^""]*)""")]
    public void ThenTheProblemShouldListTheField(string field)
    {
        using var body = JsonDocument.Parse(context.Body);
        var messages = body.RootElement.GetProperty("errors").GetProperty(field);
        Assert.True(messages.GetArrayLength() > 0, $"errors.{field} has a message");
    }

    [Then(@"the problem should list no field")]
    public void ThenTheProblemShouldListNoField()
    {
        using var body = JsonDocument.Parse(context.Body);
        Assert.False(body.RootElement.TryGetProperty("errors", out _), "Expected no errors");
    }

    [Then(@"the response should name no table, index or value")]
    public void ThenTheResponseShouldNameNoTableIndexOrValue()
    {
        foreach (var secret in (string[])["probe", Repeated, MissingParent.ToString(), Parent.ToString()])
        {
            Assert.DoesNotContain(secret, context.Body, StringComparison.OrdinalIgnoreCase);
        }
    }

    [AfterScenario]
    public async Task DisposeProbeApp()
    {
        if (_probeApp is not null)
        {
            await _probeApp.DisposeAsync();
        }
    }

    private async Task<HttpResponseMessage> AddProbeRow(object row)
    {
        var app = _probeApp ?? throw new InvalidOperationException("No probe table: the Given step did not run");
        return await app.CreateClient().PostAsJsonAsync(ConflictProbeEndpoint.Path, row);
    }
}

using System.Globalization;
using System.Net.Http.Json;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.Time;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Reqnroll;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

// security.md G-8: never edit this class or specs/baseline/ to make a test pass.
[Binding]
public sealed class RowStampSteps(AppFactory factory, ResponseContext context)
{
    // Named as the conventions name them, so a context that names them otherwise fails here; so does one
    // that stores an enum or a JSON field in any other spelling than the contract's.
    private const string CreateProbeTable = $"""
        DROP SCHEMA IF EXISTS {RowProbeModel.Schema} CASCADE;
        CREATE SCHEMA {RowProbeModel.Schema};
        CREATE TABLE {RowProbeModel.Schema}.probe (
            id uuid PRIMARY KEY,
            name text NOT NULL,
            kind text NOT NULL CHECK (kind = 'plain-row'),
            kinds text[] NOT NULL CHECK (kinds = ARRAY['special-row']),
            parts jsonb NOT NULL CHECK (parts = jsonb_build_array(jsonb_build_object(
                'partKind', 'special-row', 'innerPart', jsonb_build_object('partKind', 'special-row')))),
            created_at timestamp with time zone NOT NULL,
            updated_at timestamp with time zone NOT NULL,
            version integer NOT NULL);
        """;

    private static readonly Guid ProbeRow = Guid.Parse("00000000-0000-7000-8000-000000004721");

    private static readonly Guid OtherRow = Guid.Parse("00000000-0000-7000-8000-000000009999");
    private static readonly DateTimeOffset OldAdded = new(1999, 1, 1, 0, 0, 0, TimeSpan.Zero);
    private static readonly DateTimeOffset OldChanged = new(1999, 1, 2, 0, 0, 0, TimeSpan.Zero);
    private WebApplicationFactory<Program>? _probeApp;

    [Given(@"a probe table with times and a version")]
    public async Task GivenAProbeTable()
    {
        _probeApp = factory.WithWebHostBuilder(builder => builder.ConfigureServices(services =>
        {
            services.ConfigureDbContext<AppDbContext>(options => options.ReplaceService<IModelCustomizer, RowProbeModel>());
            services.AddTransient<IStartupFilter, RowProbeEndpoint>();
        }));
        using var scope = _probeApp.Services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.ExecuteSqlRawAsync(CreateProbeTable);
    }

    [StepDefinition(@"I add a probe row named ""([^""]*)""")]
    public async Task AddAProbeRow(string name)
    {
        var id = await RowsAsync() is { Count: 0 } ? ProbeRow : Guid.CreateVersion7();
        await SendAsync(HttpMethod.Post, RowProbeEndpoint.Path, new { id, name });
    }

    [StepDefinition(@"I rename the probe row to ""([^""]*)"", bringing version (\d+)")]
    public Task RenameTheProbeRow(string name, int version) =>
        SendAsync(HttpMethod.Put, $"{RowProbeEndpoint.Path}/{ProbeRow}", new { id = OtherRow, name, createdAt = OldAdded, updatedAt = OldChanged, version });

    [When(@"I rename every probe row to ""([^""]*)"" at once")]
    public Task RenameEveryProbeRow(string name) => SendAsync(HttpMethod.Post, RowProbeEndpoint.RenameAll, new { name });

    [When(@"I add a probe row named ""([^""]*)"" in a transaction")]
    public Task AddInATransaction(string name) =>
        SendAsync(HttpMethod.Post, RowProbeEndpoint.InTransaction, new { id = ProbeRow, name });

    [When(@"I add a probe row named ""([^""]*)"" in a transaction that is then refused")]
    public Task AddInARefusedTransaction(string name) =>
        SendAsync(HttpMethod.Post, RowProbeEndpoint.Refused, new { id = ProbeRow, name });

    [Then(@"no probe row should be stored")]
    public async Task ThenNoProbeRow() => Assert.Empty(await RowsAsync());

    [Then(@"the probe row should be named ""([^""]*)"", added at ""([^""]*)"", changed at ""([^""]*)"", at version (\d+)")]
    public async Task ThenTheProbeRowShouldBe(string name, string added, string changed, int version)
    {
        var row = Assert.Single(await RowsAsync());
        Assert.Equal(
            (ProbeRow, name, InBusinessTime(added), InBusinessTime(changed), version),
            (row.Id, row.Name, row.CreatedAt, row.UpdatedAt, row.Version));
    }

    [Then(@"every probe row should be named ""([^""]*)"", changed at ""([^""]*)"", at version (\d+)")]
    public async Task ThenEveryProbeRowShouldBe(string name, string changed, int version)
    {
        var rows = await RowsAsync();
        Assert.True(rows.Count > 1, "Expected more than one probe row");
        Assert.All(rows, row => Assert.Equal((name, InBusinessTime(changed), version), (row.Name, row.UpdatedAt, row.Version)));
    }

    [AfterScenario]
    public async Task DisposeProbeApp()
    {
        if (_probeApp is not null)
        {
            await _probeApp.DisposeAsync();
        }
    }

    private static DateTimeOffset InBusinessTime(string local)
    {
        var time = DateTime.ParseExact(local, "yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture);
        return new DateTimeOffset(time, BusinessTime.Zone.GetUtcOffset(time));
    }

    private WebApplicationFactory<Program> ProbeApp =>
        _probeApp ?? throw new InvalidOperationException("No probe table: the Given step did not run");

    private async Task SendAsync(HttpMethod method, string path, object body)
    {
        using var request = new HttpRequestMessage(method, new Uri(path, UriKind.Relative)) { Content = JsonContent.Create(body) };
        context.Response = await ProbeApp.CreateClient().SendAsync(request);
        context.Body = await context.Response.Content.ReadAsStringAsync();
    }

    private async Task<List<RowProbeRow>> RowsAsync()
    {
        using var scope = ProbeApp.Services.CreateScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Set<RowProbeRow>().AsNoTracking().ToListAsync();
    }
}

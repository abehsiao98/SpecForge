using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Reqnroll;

namespace {{PROJECT_NAMESPACE}}.Tests.Hooks;

[Binding]
public sealed class ScenarioHooks(AppFactory factory)
{
    [BeforeScenario]
    public async Task TruncateTables()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.EnsureCreatedAsync();
        // Truncate tables in FK-safe order; add DELETE statements as entities are created by /implement (/bdd green):
        // await db.Database.ExecuteSqlRawAsync("DELETE FROM [table_name]");
    }
}

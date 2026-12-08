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
        // Test hooks are exempt from the Raw SQL ban (security.md G-7).
        // Add one statement per table as entities are created by /build, e.g.:
        // await db.Database.ExecuteSqlRawAsync("TRUNCATE TABLE \"table_name\" RESTART IDENTITY CASCADE");
    }
}

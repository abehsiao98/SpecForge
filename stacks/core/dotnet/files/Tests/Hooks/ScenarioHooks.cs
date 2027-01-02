using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Reqnroll;
using Xunit;
using Xunit.Sdk;
using Xunit.v3;

// Every scenario empties every table, so the scenarios of different features must not run at once.
[assembly: Parallelization(Mode = ParallelMode.None)]

// The log of a scenario shows only when it fails.
[assembly: CaptureConsole]

namespace {{PROJECT_NAMESPACE}}.Tests.Hooks;

[Binding]
public sealed class ScenarioHooks(AppFactory factory)
{
    private const string ClearTablesSql = """
        DO $$
        DECLARE tables text;
        BEGIN
            SELECT string_agg(format('%I', tablename), ', ') INTO tables
            FROM pg_tables
            WHERE schemaname = 'public' AND tablename <> '__EFMigrationsHistory';
            IF tables IS NOT NULL THEN
                EXECUTE 'TRUNCATE ' || tables || ' RESTART IDENTITY CASCADE';
            END IF;
        END $$
        """;

    [BeforeScenario]
    public async Task ClearTables()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.ExecuteSqlRawAsync(ClearTablesSql);
    }
}

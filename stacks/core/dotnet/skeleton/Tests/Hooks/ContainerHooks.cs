using System.Diagnostics;
using Reqnroll;

namespace {{PROJECT_NAMESPACE}}.Tests.Hooks;

/// <summary>The project's own test database, new and empty for every run.</summary>
[Binding]
public static class ContainerHooks
{
    public const string ConnectionString =
        "Host=localhost;Port=5433;Database={{PROJECT_DB_NAME}};Username=postgres;Password=dev-only-postgres-password";

    [BeforeTestRun]
    public static Task StartDatabase() => Just("db-test");

    [AfterTestRun]
    public static Task StopDatabase() => Just("db-test-stop");

    // just finds the project's justfile above the test output.
    private static async Task Just(string recipe)
    {
        using var process = Process.Start(new ProcessStartInfo("just", recipe)
        {
            WorkingDirectory = AppContext.BaseDirectory,
            RedirectStandardError = true,
        }) ?? throw new InvalidOperationException($"just {recipe} did not start.");
        var problem = await process.StandardError.ReadToEndAsync();
        await process.WaitForExitAsync();
        if (process.ExitCode != 0)
        {
            throw new InvalidOperationException($"just {recipe} failed: {problem}");
        }
    }
}

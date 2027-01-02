using System.Diagnostics;
using System.Globalization;
using System.Text.Json;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.MutationTests;

// The one test Stryker.NET runs on each broken copy of the core: a feature's examples, on the
// AcceptanceHost beside this test, whose Api.dll is the broken one. It and the core it starts read which
// place is broken from the file Stryker.NET names in the environment.
public sealed class ExamplesTest
{
    [Fact]
    public async Task ExamplesPass()
    {
        var start = new ProcessStartInfo("node", JsonSerializer.Deserialize<string[]>(Required("MUTATION_TEST")) ?? [])
        {
            WorkingDirectory = AppContext.BaseDirectory,
            RedirectStandardOutput = true,
        };
        start.Environment["ACCEPTANCE_CORE"] = "dotnet AcceptanceHost.dll";
        // It pays off only in a core that runs longer than these seconds.
        start.Environment["DOTNET_TieredPGO"] = "0";
        if (ActiveMutant() is >= 0 and var mutant)
        {
            start.Environment["MUTANT"] = mutant.ToString(CultureInfo.InvariantCulture);
        }

        using var examples = Process.Start(start) ?? throw new InvalidOperationException("node did not start");
        var said = await examples.StandardOutput.ReadToEndAsync(TestContext.Current.CancellationToken);
        await examples.WaitForExitAsync(TestContext.Current.CancellationToken);
        Assert.True(examples.ExitCode == 0, said);
    }

    private static int ActiveMutant()
    {
        if (Environment.GetEnvironmentVariable("STRYKER_MUTANT_FILE") is not { } path)
        {
            return -1;
        }

        using var file = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
        Span<byte> number = stackalloc byte[sizeof(int)];
        file.ReadExactly(number);
        return BitConverter.ToInt32(number);
    }

    private static string Required(string name) =>
        Environment.GetEnvironmentVariable(name)
        ?? throw new InvalidOperationException($"{name} is not set: run just mutate");
}

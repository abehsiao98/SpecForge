using ArchUnitNET.Loader;
using ArchUnitNET.xUnitV3;
using Xunit;
using static ArchUnitNET.Fluent.ArchRuleDefinition;

namespace {{PROJECT_NAMESPACE}}.ArchitectureTests;

// IConfiguration is Program.cs's to read, which BannedSymbols.txt cannot say.
public sealed class SettingsTests
{
    private static readonly ArchUnitNET.Domain.Architecture Architecture =
        new ArchLoader()
            .LoadAssemblies(typeof(Program).Assembly)
            .Build();

    [Fact]
    public void BusinessCodeShouldNotReadTheConfiguration() =>
        Types().That().HaveFullNameMatching(BusinessCode.FullName)
            .Should().NotDependOnAny(Types(true).That().ResideInNamespaceOrBelow("Microsoft.Extensions.Configuration"))
            .Because("settings reach business code as IOptions<AppSettings>, checked when the app starts")
            .Check(Architecture);
}

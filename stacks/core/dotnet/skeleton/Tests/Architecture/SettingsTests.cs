using ArchUnitNET.Loader;
using ArchUnitNET.xUnit;
using Xunit;
using static ArchUnitNET.Fluent.ArchRuleDefinition;

namespace {{PROJECT_NAMESPACE}}.Tests.Architecture;

// BannedSymbols.txt bans reading the environment everywhere; IConfiguration is Program.cs's to read,
// which a banned API cannot say.
public sealed class SettingsTests
{
    private static readonly ArchUnitNET.Domain.Architecture Architecture =
        new ArchLoader()
            .LoadAssemblies(typeof(Program).Assembly)
            .Build();

    [Fact]
    public void BusinessCodeShouldNotReadTheConfiguration() =>
        Types().That().ResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Features")
            .Or().ResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Domain")
            .Should().NotDependOnAny(Types(true).That().ResideInNamespaceOrBelow("Microsoft.Extensions.Configuration"))
            .Because("settings reach business code as IOptions<AppSettings>, checked when the app starts")
            .Check(Architecture);
}

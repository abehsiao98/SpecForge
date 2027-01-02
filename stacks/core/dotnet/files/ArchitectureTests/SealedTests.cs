using ArchUnitNET.Loader;
using ArchUnitNET.xUnitV3;
using Xunit;
using static ArchUnitNET.Fluent.ArchRuleDefinition;

// The log of a test shows only when it fails.
[assembly: CaptureConsole]

namespace {{PROJECT_NAMESPACE}}.ArchitectureTests;

public sealed class SealedTests
{
    private static readonly ArchUnitNET.Domain.Architecture Architecture =
        new ArchLoader()
            .LoadAssemblies(typeof(Program).Assembly)
            .Build();

    [Fact]
    public void ClassesAreSealedUnlessAbstract()
    {
        Classes().That().AreNotAbstract()
            .And().AreNot(typeof(Program))
            .And().DoNotResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Generated")
            .And().DoNotResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Infrastructure.Data.Migrations")
            .Should().BeSealed()
            .Check(Architecture);
    }
}

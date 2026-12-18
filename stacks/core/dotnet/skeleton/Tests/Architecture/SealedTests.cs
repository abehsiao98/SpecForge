using ArchUnitNET.Loader;
using ArchUnitNET.xUnit;
using Xunit;
using static ArchUnitNET.Fluent.ArchRuleDefinition;

namespace {{PROJECT_NAMESPACE}}.Tests.Architecture;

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

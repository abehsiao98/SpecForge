using ArchUnitNET.Loader;
using ArchUnitNET.xUnit;
using Xunit;
using static ArchUnitNET.Fluent.ArchRuleDefinition;
using static ArchUnitNET.Fluent.Slices.SliceRuleDefinition;

namespace {{PROJECT_NAMESPACE}}.Tests.Architecture;

public sealed class SliceIsolationTests
{
    private static readonly ArchUnitNET.Domain.Architecture Architecture =
        new ArchLoader()
            .LoadAssemblies(typeof(Program).Assembly)
            .Build();

    [Fact]
    public void FeatureSlicesShouldNotDependOnEachOther()
    {
        Slices()
            .Matching("{{PROJECT_NAMESPACE}}.Features.(*).**")
            .Should().NotDependOnEachOther()
            .Check(Architecture);
    }

    [Fact]
    public void DomainShouldNotDependOnInfrastructure()
    {
        Types().That().ResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Domain")
            .Should().NotDependOnAny(Types().That().ResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Infrastructure"))
            .Because("Domain layer must not reference infrastructure concerns")
            .Check(Architecture);
    }

    [Fact]
    public void SharedCodeShouldNotDependOnFeatures()
    {
        Types().That().ResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Domain")
            .Or().ResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Infrastructure")
            .Should().NotDependOnAny(Types().That().ResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Features"))
            .Because("two slices would meet through the shared code")
            .WithoutRequiringPositiveResults()
            .Check(Architecture);
    }
}

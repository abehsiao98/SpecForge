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
        // (*) groups types by slice: only dependencies between two slices fail, not within one.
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
    public void FeatureSlicesShouldNotDependOnTests()
    {
        // Features/ stays empty until /build adds the first slice, so an empty selection must pass.
        Types().That().ResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Features")
            .Should().NotDependOnAny(Types().That().ResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Tests"))
            .Because("Production code must not reference test code")
            .WithoutRequiringPositiveResults()
            .Check(Architecture);
    }
}

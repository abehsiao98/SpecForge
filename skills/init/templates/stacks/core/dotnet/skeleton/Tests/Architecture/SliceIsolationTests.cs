using ArchUnitNET.Loader;
using ArchUnitNET.xUnit;
using Xunit;
using static ArchUnitNET.Fluent.ArchRuleDefinition;
using static ArchUnitNET.Fluent.Slices.SliceRuleDefinition;

namespace {{PROJECT_NAMESPACE}}.Tests.Architecture;

/// <summary>
/// Enforces Vertical Slice Architecture boundaries via ArchUnitNET.
/// Backend counterpart of eslint-plugin-boundaries on the web side.
/// </summary>
public sealed class SliceIsolationTests
{
    private static readonly ArchUnitNET.Domain.Architecture Architecture =
        new ArchLoader()
            .LoadAssemblies(typeof(Program).Assembly)
            .Build();

    [Fact]
    public void FeatureSlicesShouldNotDependOnEachOther()
    {
        // Slices API groups types by the first captured segment (*),
        // then NotDependOnEachOther checks cross-slice deps only — intra-slice deps are allowed.
        // Pattern "Features.(*).**" matches types at depth >= 2 (e.g., Features.Orders.Create),
        // which is all types in our convention (each action lives in its own sub-namespace).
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

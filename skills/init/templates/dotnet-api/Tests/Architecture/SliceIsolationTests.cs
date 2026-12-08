using ArchUnitNET.Domain;
using ArchUnitNET.Fluent;
using ArchUnitNET.Fluent.Slices;
using ArchUnitNET.Loader;
using ArchUnitNET.xUnit;
using static ArchUnitNET.Fluent.ArchRuleDefinition;
using static ArchUnitNET.Fluent.Slices.SliceRuleDefinition;

namespace {{PROJECT_NAMESPACE}}.Tests.Architecture;

/// <summary>
/// Enforces Vertical Slice Architecture boundaries via ArchUnitNET.
/// Backend counterpart of eslint-plugin-boundaries on the web side.
/// </summary>
public sealed class SliceIsolationTests
{
    private static readonly System.Reflection.Assembly DomainAssembly =
        typeof(Program).Assembly;

    private static readonly ArchUnitNET.Domain.Architecture Architecture =
        new ArchLoader()
            .LoadAssemblies(DomainAssembly)
            .Build();

    private static IObjectProvider<IType> InfrastructureTypes =>
        Types().That().ResideInNamespace("{{PROJECT_NAMESPACE}}.Infrastructure", useRegularExpressions: false);

    private static IObjectProvider<IType> DomainTypes =>
        Types().That().ResideInNamespace("{{PROJECT_NAMESPACE}}.Domain", useRegularExpressions: false);

    [Fact]
    public void Feature_slices_should_not_depend_on_each_other()
    {
        // Slices API groups types by the first captured segment (*),
        // then NotDependOnEachOther checks cross-slice deps only — intra-slice deps are allowed.
        // Pattern "Features.(*).**" matches types at depth >= 2 (e.g., Features.Orders.Create),
        // which is all types in our convention (each action lives in its own sub-namespace).
        Slices()
            .Matching("{{PROJECT_NAMESPACE}}.Features.(*).**")
            .Should().NotDependOnEachOther()
            .Because("Vertical Slice Architecture: slices must be independent")
            .Check(Architecture);
    }

    [Fact]
    public void Domain_should_not_depend_on_infrastructure()
    {
        DomainTypes
            .Should().NotDependOnAny(InfrastructureTypes)
            .Because("Domain layer must not reference infrastructure concerns")
            .Check(Architecture);
    }

    [Fact]
    public void Feature_slices_should_not_depend_on_tests()
    {
        Types().That()
            .ResideInNamespace("{{PROJECT_NAMESPACE}}.Features", useRegularExpressions: false)
            .Should().NotDependOnAny(
                Types().That().ResideInNamespace("{{PROJECT_NAMESPACE}}.Tests", useRegularExpressions: false))
            .Because("Production code must not reference test code")
            .Check(Architecture);
    }
}

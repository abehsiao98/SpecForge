using System.Runtime.CompilerServices;
using ArchUnitNET.Loader;
using ArchUnitNET.xUnitV3;
using Xunit;
using static ArchUnitNET.Fluent.ArchRuleDefinition;
using static ArchUnitNET.Fluent.Slices.SliceRuleDefinition;

namespace {{PROJECT_NAMESPACE}}.ArchitectureTests;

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
    public void DomainShouldNotKnowTheFrameworks()
    {
        Types().That().ResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Domain")
            .Should().NotDependOnAny(Types(true).That().HaveFullNameMatching(@"^(Microsoft\.(AspNetCore|EntityFrameworkCore|Extensions)|Npgsql)\."))
            .Because("a business rule outlives the web framework and the database: take what it needs as values")
            .Check(Architecture);
    }

    // The rules above, and Features' own, look by namespace: code anywhere else would pass them all.
    [Fact]
    public void CodeShouldLiveInTheTemplatesFolders()
    {
        const string Root = "{{PROJECT_NAMESPACE}}";
        string[] folders = [$"{Root}.Features", $"{Root}.Domain", $"{Root}.Infrastructure", $"{Root}.Generated"];
        Assert.Empty(typeof(Program).Assembly.GetTypes()
            .Where(type => type != typeof(Program)
                && !type.IsNested
                && !type.Name.StartsWith('<')
                && !type.IsDefined(typeof(CompilerGeneratedAttribute), inherit: false)
                && (type.Namespace is null || type.Namespace == Root || type.Namespace.StartsWith($"{Root}.", StringComparison.Ordinal))
                && !folders.Any(folder => type.Namespace == folder || type.Namespace?.StartsWith($"{folder}.", StringComparison.Ordinal) == true))
            .Select(type => type.FullName));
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

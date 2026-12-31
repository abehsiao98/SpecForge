using System.Reflection;
using System.Runtime.CompilerServices;
using System.Text.RegularExpressions;
using ArchUnitNET.Loader;
using ArchUnitNET.xUnit;
using Xunit;
using static ArchUnitNET.Fluent.ArchRuleDefinition;

namespace {{PROJECT_NAMESPACE}}.Tests.Architecture;

// What no analyzer of the SDK checks.
public sealed partial class BusinessCodeTests
{
    private static readonly ArchUnitNET.Domain.Architecture Architecture =
        new ArchLoader()
            .LoadAssemblies(typeof(Program).Assembly)
            .Build();

    [GeneratedRegex(@"\b(null|default)!")]
    private static partial Regex NullForgiven();

    [Fact]
    public void RefusalsShouldBeAppExceptions() =>
        Types().That().ResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Features")
            .Or().ResideInNamespaceOrBelow("{{PROJECT_NAMESPACE}}.Domain")
            .Should().NotDependOnAny(Types(true).That().HaveFullNameMatching(@"^System\.(InvalidOperation|Argument|ArgumentOutOfRange)Exception$"))
            .Because("the user would get a 500: throw ConflictException, NotFoundException or AppValidationException")
            .Check(Architecture);

    [Fact]
    public void CodeShouldNotUseDynamic() =>
        Types().That().ResideInAssembly(typeof(Program).Assembly)
            .Should().NotDependOnAny(Types(true).That().ResideInNamespaceOrBelow("Microsoft.CSharp.RuntimeBinder"))
            .Because("the compiler checks nothing on a dynamic value")
            .Check(Architecture);

    // Its own methods change a value, so each change passes the rules they check.
    [Fact]
    public void SettersShouldBePrivate() =>
        Assert.Empty(BusinessTypes("Features", "Domain", "Infrastructure.Data.Entities")
            .SelectMany(type => type.GetProperties(BindingFlags.Public | BindingFlags.Static | BindingFlags.Instance | BindingFlags.DeclaredOnly))
            .Where(property => property.GetSetMethod() is { } setter
                && !setter.ReturnParameter.GetRequiredCustomModifiers().Contains(typeof(IsExternalInit)))
            .Select(property => $"{property.DeclaringType}.{property.Name}"));

    // An exception is a class to extend by design.
    [Fact]
    public void CodeShouldNotBeSharedByInheritance() =>
        Assert.Empty(BusinessTypes("Features", "Domain", "Infrastructure.Data.Entities")
            .Where(type => type is { IsClass: true, IsAbstract: true, IsSealed: false } && !type.IsAssignableTo(typeof(Exception)))
            .Select(type => type.FullName));

    // A constructor that takes the provider hides what the class needs.
    [Fact]
    public void DependenciesShouldBeNamedInTheConstructor() =>
        Assert.Empty(BusinessTypes("Features", "Domain")
            .Where(type => type.GetConstructors().Any(constructor =>
                constructor.GetParameters().Any(parameter => parameter.ParameterType == typeof(IServiceProvider))))
            .Select(type => type.FullName));

    private static IEnumerable<System.Type> BusinessTypes(params string[] folders) =>
        typeof(Program).Assembly.GetTypes().Where(type => folders.Any(folder =>
            type.Namespace == $"{{PROJECT_NAMESPACE}}.{folder}"
            || type.Namespace?.StartsWith($"{{PROJECT_NAMESPACE}}.{folder}.", StringComparison.Ordinal) == true));

    // An entity's navigation property is the one place EF Core fills in after the constructor.
    [Fact]
    public void NullShouldNotPassAsAValue() =>
        Assert.Empty(SuppressionTests.Sources()
            .Where(path => path.StartsWith("Api/", StringComparison.Ordinal)
                && !path.StartsWith("Api/Infrastructure/Data/Entities/", StringComparison.Ordinal))
            .SelectMany(path => SuppressionTests.LinesOf(path)
                .Where(entry => NullForgiven().IsMatch(entry.Line))
                .Select(entry => entry.Place)));
}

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

    [Fact]
    public void AsyncMethodsShouldReturnATask() =>
        Assert.Empty(typeof(Program).Assembly.GetTypes()
            .SelectMany(type => type.GetMethods(
                BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Static | BindingFlags.Instance | BindingFlags.DeclaredOnly))
            .Where(method => method.ReturnType == typeof(void) && method.IsDefined(typeof(AsyncStateMachineAttribute)))
            .Select(method => $"{method.DeclaringType}.{method.Name}"));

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

using System.Reflection;
using System.Runtime.CompilerServices;
using System.Text.RegularExpressions;
using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using ArchUnitNET.Domain;
using ArchUnitNET.Domain.Extensions;
using ArchUnitNET.Loader;
using ArchUnitNET.xUnit;
using Xunit;
using static ArchUnitNET.Fluent.ArchRuleDefinition;

namespace {{PROJECT_NAMESPACE}}.ArchitectureTests;

// What no analyzer of the SDK checks.
public sealed partial class BusinessCodeTests
{
    private static readonly ArchUnitNET.Domain.Architecture Architecture =
        new ArchLoader()
            .LoadAssemblies(typeof(Program).Assembly)
            .Build();

    [GeneratedRegex(@"\b(null|default)!")]
    private static partial Regex NullForgiven();

    [GeneratedRegex(@"\bcatch\s*\(\s*[\w.]*\b((Db|Npgsql|Postgres)\w*)?Exception\b")]
    private static partial Regex DatabaseErrorCaught();

    [GeneratedRegex(@"(^|[\s>])(_|(var|Task(<.+>)?) \w+) = (?![^;]*\bawait\b)[^;]*Async\(")]
    private static partial Regex WorkNotAwaited();

    [GeneratedRegex(@"\{@?\w*(Password|Secret|Token)\}.*""", RegexOptions.IgnoreCase)]
    private static partial Regex SecretLogged();

    [GeneratedRegex(@"\.(CurrentValues?|SetValues)\b")]
    private static partial Regex SetterPassedBy();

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

    // A lambda or an async method runs in a class nested in its own.
    [Fact]
    public void MethodsOnlyTheirOwnClassCallsShouldBePrivate()
    {
        var calledFromOutside = Architecture.Types
            .SelectMany(type => type.Members)
            .SelectMany(member => member.GetMethodCallDependencies()
                .Where(call => OutermostOf(member) != OutermostOf(call.TargetMember))
                .Select(call => call.TargetMember.FullName))
            .ToHashSet(StringComparer.Ordinal);
        var chosen = BusinessTypes("Features", "Domain", "Infrastructure.Data.Entities")
            .Where(type => type is { IsInterface: false, IsNested: false })
            .SelectMany(MethodsOfItsOwn)
            .ToHashSet(StringComparer.Ordinal);
        Assert.Empty(Architecture.Types
            .SelectMany(type => type.Members.OfType<MethodMember>())
            .Where(method => method.Visibility != Visibility.Private
                && chosen.Contains($"{method.DeclaringType.FullName}.{method.Name.Split('(')[0]}")
                && !calledFromOutside.Contains(method.FullName))
            .Select(method => method.FullName));
    }

    private static string OutermostOf(IMember member) => member.DeclaringType.FullName.Split('+', '/')[0];

    // Not those an interface or a base class asks for, nor those the compiler writes for a record.
    private static IEnumerable<string> MethodsOfItsOwn(System.Type type)
    {
        var asked = type.GetInterfaces().SelectMany(contract => type.GetInterfaceMap(contract).TargetMethods).ToHashSet();
        return type.GetMethods(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Static | BindingFlags.Instance | BindingFlags.DeclaredOnly)
            .Where(method => !method.IsSpecialName
                && method.GetBaseDefinition() == method
                && !asked.Contains(method)
                && !method.IsDefined(typeof(CompilerGeneratedAttribute), inherit: false))
            .Select(method => $"{type.FullName}.{method.Name}");
    }

    // An exception is a class to extend by design.
    [Fact]
    public void CodeShouldNotBeSharedByInheritance() =>
        Assert.Empty(BusinessTypes("Features", "Domain", "Infrastructure.Data.Entities")
            .Where(type => type is { IsClass: true, IsAbstract: true, IsSealed: false } && !type.IsAssignableTo(typeof(Exception)))
            .Select(type => type.FullName));

    // A fake in the tests counts: standing in for another service is what an interface is for.
    [Fact]
    public void InterfacesShouldHaveMoreThanOneClass()
    {
        var classes = new[] { typeof(Program).Assembly, typeof(AppFactory).Assembly }
            .SelectMany(assembly => assembly.GetTypes())
            .Where(type => !type.IsInterface)
            .ToArray();
        Assert.Empty(BusinessTypes("Features", "Domain", "Infrastructure")
            .Where(type => type.IsInterface && type != typeof(IEndpointModule)
                && classes.Count(candidate => candidate.GetInterfaces().Any(contract => Definition(contract) == type)) < 2)
            .Select(type => type.FullName));
    }

    private static System.Type Definition(System.Type type) => type.IsGenericType ? type.GetGenericTypeDefinition() : type;

    // A constructor that takes the provider hides what the class needs.
    [Fact]
    public void DependenciesShouldBeNamedInTheConstructor() =>
        Assert.Empty(BusinessTypes("Features", "Domain")
            .Where(type => type.GetConstructors().Any(constructor =>
                constructor.GetParameters().Any(parameter => parameter.ParameterType == typeof(IServiceProvider))))
            .Select(type => type.FullName));

    // CA2016 only sees a token that is not passed on, not a method that never asks for one.
    [Fact]
    public void AsyncMethodsShouldTakeACancellationToken() =>
        Assert.Empty(BusinessTypes("Features", "Domain")
            .Where(type => !type.IsDefined(typeof(CompilerGeneratedAttribute), inherit: false))
            .SelectMany(type => type.GetMethods(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Static | BindingFlags.Instance | BindingFlags.DeclaredOnly))
            .Where(method => !method.IsDefined(typeof(CompilerGeneratedAttribute), inherit: false)
                && (method.ReturnType.IsAssignableTo(typeof(Task)) || method.ReturnType.Name.StartsWith("ValueTask", StringComparison.Ordinal))
                && !method.GetParameters().Any(parameter => parameter.ParameterType == typeof(CancellationToken)))
            .Select(method => $"{method.DeclaringType}.{method.Name}"));

    // Every request shares it, and a restart loses it. A table of constants is a FrozenDictionary or a switch.
    [Fact]
    public void StaticStateShouldNotChange() =>
        Assert.Empty(BusinessTypes("Features", "Domain")
            .Where(type => !type.IsDefined(typeof(CompilerGeneratedAttribute), inherit: false))
            .SelectMany(type => type.GetFields(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Static | BindingFlags.DeclaredOnly))
            .Where(field => !field.IsLiteral && (!field.IsInitOnly || IsChangeable(field.FieldType)))
            .Select(field => $"{field.DeclaringType}.{field.Name}"));

    private static bool IsChangeable(System.Type type) =>
        type.Namespace is "System.Collections.Generic" or "System.Collections.Concurrent"
        && !type.Name.StartsWith("IReadOnly", StringComparison.Ordinal);

    // The exception handler answers it with 409 or 500, and logs it.
    [Fact]
    public void DatabaseErrorsShouldReachTheHandler() => Assert.Empty(BusinessLines(DatabaseErrorCaught()));

    // The template of a log message.
    [Fact]
    public void SecretsShouldStayOutOfTheLog() => Assert.Empty(BusinessLines(SecretLogged()));

    // EF Core's entry sets a property the entity keeps private, past the rules its methods check.
    [Fact]
    public void EntitiesShouldChangeThroughTheirMethods() => Assert.Empty(BusinessLines(SetterPassedBy()));

    // A discard, or a variable nobody awaits, silences the compiler's CS4014, and the work's failure with it.
    [Fact]
    public void AsyncWorkShouldBeAwaited() => Assert.Empty(BusinessLines(WorkNotAwaited()));

    private static IEnumerable<string> BusinessLines(Regex pattern) =>
        SuppressionTests.Sources()
            .Where(path => path.StartsWith("Api/Features/", StringComparison.Ordinal) || path.StartsWith("Api/Domain/", StringComparison.Ordinal))
            .SelectMany(SuppressionTests.LinesOf)
            .Where(entry => pattern.IsMatch(entry.Line))
            .Select(entry => entry.Place);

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

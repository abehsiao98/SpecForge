using System.Reflection;
using System.Runtime.CompilerServices;
using System.Text.RegularExpressions;
using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using ArchUnitNET.Domain;
using ArchUnitNET.Domain.Extensions;
using ArchUnitNET.Loader;
using ArchUnitNET.xUnitV3;
using Xunit;
using static ArchUnitNET.Fluent.ArchRuleDefinition;

namespace {{PROJECT_NAMESPACE}}.ArchitectureTests;

// What no analyzer of the SDK checks.
public sealed partial class BusinessCodeTests
{
    private static readonly Architecture Architecture =
        new ArchLoader()
            .LoadAssemblies(typeof(Program).Assembly)
            .Build();

    [GeneratedRegex(@"\$?""([^""\\]|\\.)*""|//.*$")]
    private static partial Regex TextOrComment();

    [GeneratedRegex(@"\{[^{}]*\}")]
    private static partial Regex ValueInText();

    [GeneratedRegex(@"[\w)\]>]!(?!=)")]
    private static partial Regex NullForgiven();

    [GeneratedRegex(@"= (null|default)!;")]
    private static partial Regex NavigationStart();

    [GeneratedRegex(@"(?<query>[^;{}]*)\b(To(List|Array|Dictionary|HashSet)Async|AsEnumerable|AsAsyncEnumerable)\([^()]*\)\)*\s*\.(Where|First|Last|Single|Skip|Take|Count|Any|All|Order|Sum|Min|Max|Average|Find|Exists|GroupBy|Distinct)")]
    private static partial Regex ReadWhole();

    [GeneratedRegex(@"\.(Where|Take)\(")]
    private static partial Regex Narrowed();

    [GeneratedRegex(@"\bcatch\s*\(\s*[\w.]*\b((Db|Npgsql|Postgres)\w*)?Exception\b")]
    private static partial Regex DatabaseErrorCaught();

    [GeneratedRegex(@"(^|[\s>])(_|(var|Task(<.+>)?) \w+) = (?![^;]*\bawait\b)[^;]*Async\(")]
    private static partial Regex WorkNotAwaited();

    // Not in an interpolated text, whose values are no log fields, nor in a route, which starts with a slash.
    [GeneratedRegex(@"(?<!\$)""(?!/)([^""\\]|\\.)*\{@?\w*(Password|Secret|Token|Authorization|Cookie|Email|Phone)\}", RegexOptions.IgnoreCase)]
    private static partial Regex SecretLogged();

    // An address written here, whose path alone may hold values, or one of the settings.
    [GeneratedRegex(@"(\b_?http\.(Get|Post|Put|Patch|Delete)\w*(<[^()]*>)?\(|new HttpRequestMessage\(\s*HttpMethod\.\w+,)(?!\s*\$?""(https://[^{}""/]+/|/?\w(?!\w*:)))|\bRequestUri\s*=|\bBaseAddress\s*=(?![^;]*\.Value\.)")]
    private static partial Regex AddressComputed();

    // A name written here, or a folder of ours with a name that Path.GetFileName has taken the folders off.
    [GeneratedRegex(@"\b(File\.(?!Exists\b)\w+|PhysicalFile|SendFileAsync)\((?!\s*(""|Path\.Combine\(\s*(AppContext\.BaseDirectory|[\w.]+\.Value\.\w+)(\s*,\s*(""[^""]*""|Path\.GetFileName\(([^()]|\(\))*\)))+\s*\)))")]
    private static partial Regex FileNameComputed();

    [GeneratedRegex(@"\.(CurrentValues?|SetValues)\b")]
    private static partial Regex SetterPassedBy();

    [Fact]
    public void RefusalsShouldBeAppExceptions() =>
        Types().That().HaveFullNameMatching(BusinessCode.FullName)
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
        Assert.Empty(BusinessCode.Types()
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
        var chosen = BusinessCode.Types()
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
        Assert.Empty(BusinessCode.Types()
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
        Assert.Empty(typeof(Program).Assembly.GetTypes()
            .Where(type => type.IsInterface && type != typeof(IEndpointModule)
                && classes.Count(candidate => candidate.GetInterfaces().Any(contract => Definition(contract) == type)) < 2)
            .Select(type => type.FullName));
    }

    private static System.Type Definition(System.Type type) => type.IsGenericType ? type.GetGenericTypeDefinition() : type;

    // A constructor that takes the provider hides what the class needs.
    [Fact]
    public void DependenciesShouldBeNamedInTheConstructor() =>
        Assert.Empty(BusinessCode.Types()
            .Where(type => type.GetConstructors().Any(constructor =>
                constructor.GetParameters().Any(parameter => parameter.ParameterType == typeof(IServiceProvider))))
            .Select(type => type.FullName));

    // CA2016 only sees a token that is not passed on, not a method that never asks for one.
    [Fact]
    public void AsyncMethodsShouldTakeACancellationToken() =>
        Assert.Empty(BusinessCode.Types()
            .Where(type => !type.IsDefined(typeof(CompilerGeneratedAttribute), inherit: false))
            .SelectMany(type => type.GetMethods(BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Static | BindingFlags.Instance | BindingFlags.DeclaredOnly))
            .Where(method => !method.IsDefined(typeof(CompilerGeneratedAttribute), inherit: false)
                && (method.ReturnType.IsAssignableTo(typeof(Task)) || method.ReturnType.Name.StartsWith("ValueTask", StringComparison.Ordinal))
                && !method.GetParameters().Any(parameter => parameter.ParameterType == typeof(CancellationToken)))
            .Select(method => $"{method.DeclaringType}.{method.Name}"));

    // Every request shares it, and a restart loses it. A table of constants is a FrozenDictionary or a switch.
    [Fact]
    public void StaticStateShouldNotChange() =>
        Assert.Empty(BusinessCode.Types()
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

    // A request that chooses the host reaches the servers behind ours (security.md G-3). The name lets the
    // pattern find the calls.
    [Fact]
    public void RequestsShouldGoToOurAddresses()
    {
        var misnamed = BusinessCode.Types()
            .SelectMany(type => type.GetConstructors())
            .SelectMany(constructor => constructor.GetParameters())
            .Where(parameter => parameter.ParameterType == typeof(HttpClient) && parameter.Name != "http")
            .Select(parameter => $"{parameter.Member.DeclaringType}: call the HttpClient http, not {parameter.Name}");
        Assert.Empty(BusinessPlaces(AddressComputed()).Concat(misnamed));
    }

    // A name such as ../../appsettings.json reaches any file (security.md G-9).
    [Fact]
    public void FilesShouldBeNamedByUs() => Assert.Empty(BusinessPlaces(FileNameComputed()));

    // EF Core's entry sets a property the entity keeps private, past the rules its methods check.
    [Fact]
    public void EntitiesShouldChangeThroughTheirMethods() => Assert.Empty(BusinessLines(SetterPassedBy()));

    // A discard, or a variable nobody awaits, silences the compiler's CS4014, and the work's failure with it.
    [Fact]
    public void AsyncWorkShouldBeAwaited() => Assert.Empty(BusinessLines(WorkNotAwaited()));

    private static IEnumerable<string> BusinessLines(Regex pattern) =>
        BusinessCode.Sources()
            .SelectMany(SuppressionTests.LinesOf)
            .Where(entry => pattern.IsMatch(entry.Line))
            .Select(entry => entry.Place);

    // For what may run over several lines: where each match starts.
    private static IEnumerable<string> BusinessPlaces(Regex pattern) =>
        BusinessCode.Sources()
            .Select(path => (path, text: string.Join('\n', SuppressionTests.LinesOf(path).Select(entry => entry.Line))))
            .SelectMany(file => pattern.Matches(file.text)
                .Select(match => $"{file.path}:{file.text[..match.Index].Count(letter => letter == '\n') + 1}"));

    // A row that is not there answers 500, not 404. An entity's navigation property is the one place EF Core
    // fills in after the constructor; the template's own files read what the framework promises.
    [Fact]
    public void NullShouldNotPassAsAValue() =>
        Assert.Empty(BusinessCode.Sources()
            .SelectMany(path => SuppressionTests.LinesOf(path)
                .Where(entry => NullForgiven().IsMatch(CodeOf(entry.Line))
                    && !(path.StartsWith("Api/Infrastructure/Data/Entities/", StringComparison.Ordinal) && NavigationStart().IsMatch(entry.Line)))
                .Select(entry => entry.Place)));

    // Without its texts and its comment; an interpolated text keeps its values.
    private static string CodeOf(string line) =>
        TextOrComment().Replace(line, text => text.Value[0] == '$' ? string.Concat(ValueInText().Matches(text.Value)) : "");

    // The database filters, sorts, counts and pages with an index; here every row travels first.
    [Fact]
    public void QueriesShouldNotReadTheWholeTable() =>
        Assert.Empty(BusinessCode.Sources()
            .Select(path => (path, text: string.Join('\n', SuppressionTests.LinesOf(path).Select(entry => entry.Line))))
            .SelectMany(file => ReadWhole().Matches(file.text)
                .Where(read => !Narrowed().IsMatch(read.Groups["query"].Value))
                .Select(read => $"{file.path}:{file.text[..(read.Index + read.Groups["query"].Length)].Count(letter => letter == '\n') + 1}")));
}

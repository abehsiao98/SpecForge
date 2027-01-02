using System.Text.RegularExpressions;

namespace {{PROJECT_NAMESPACE}}.ArchitectureTests;

// The product's own code: all of Features and Domain, and what Infrastructure holds beyond the template's
// files, which stack.ts protects, and the migrations.
internal static partial class BusinessCode
{
    // For ArchUnitNET, which takes a pattern of full names.
    public const string FullName =
        @"^{{PROJECT_NAMESPACE}}\.(Features|Domain|Infrastructure(?!\.(ErrorHandling|Http|Observability|Routing|Settings|Time|Data\.Migrations)\.|\.Data\.[^.]+$))\.";

    [GeneratedRegex(FullName)]
    private static partial Regex Type();

    [GeneratedRegex(@"^Api/(Features|Domain|Infrastructure(?!/(ErrorHandling|Http|Observability|Routing|Settings|Time|Data/Migrations)/|/Data/[^/]+$))/")]
    private static partial Regex Source();

    public static IEnumerable<Type> Types() =>
        typeof(Program).Assembly.GetTypes().Where(type => Type().IsMatch(type.FullName ?? ""));

    public static IEnumerable<string> Sources() => SuppressionTests.Sources().Where(path => Source().IsMatch(path));
}

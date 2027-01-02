using {{PROJECT_NAMESPACE}}.Features.BadCode;

namespace {{PROJECT_NAMESPACE}}.Domain;

// ✗ SliceIsolationTests.SharedCodeShouldNotDependOnFeatures
internal static class BadCodeUser
{
    public static string Feature => Mistakes.Missing();
}

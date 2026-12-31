using {{PROJECT_NAMESPACE}}.Features.BadCode;

namespace {{PROJECT_NAMESPACE}}.Domain;

// ✗ SliceIsolationTests.SharedCodeShouldNotDependOnFeatures
public sealed class BadCodeUser
{
    public Mistakes Feature { get; } = new();
}

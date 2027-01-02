using {{PROJECT_NAMESPACE}}.Features.BadCode;

namespace {{PROJECT_NAMESPACE}}.Features.BadOther;

// ✗ SliceIsolationTests.FeatureSlicesShouldNotDependOnEachOther
internal static class Reuses
{
    public static string Taken => Mistakes.Missing();
}

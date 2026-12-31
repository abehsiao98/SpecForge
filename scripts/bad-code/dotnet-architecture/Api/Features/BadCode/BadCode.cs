namespace {{PROJECT_NAMESPACE}}.Features.BadCode;

// Builds, and breaks one architecture test with each member.
internal static class Mistakes
{
    // ✗ BusinessCodeTests.RefusalsShouldBeAppExceptions
    public static void Refuses() => throw new InvalidOperationException("x");

    // ✗ BusinessCodeTests.CodeShouldNotUseDynamic
    public static object Untyped(dynamic value) => value.Name;

    // ✗ BusinessCodeTests.NullShouldNotPassAsAValue
    public static string Missing() => null!;
}

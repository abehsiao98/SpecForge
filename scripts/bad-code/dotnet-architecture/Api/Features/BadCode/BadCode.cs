using Microsoft.EntityFrameworkCore;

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

    // ✗ BusinessCodeTests.QueriesShouldNotReadTheWholeTable
    public static async Task<int> Filters(IQueryable<string> names, CancellationToken ct) =>
        (await names.ToListAsync(ct))
            .Where(name => name.Length > 1).Sum(name => name.Length);
}

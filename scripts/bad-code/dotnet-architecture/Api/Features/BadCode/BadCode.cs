namespace {{PROJECT_NAMESPACE}}.Features.BadCode;

// Builds, and breaks one architecture test with each member.
public sealed class Mistakes
{
    // ✗ BusinessCodeTests.RefusalsShouldBeAppExceptions
    public void Refuses() => throw new InvalidOperationException("x");

    // ✗ BusinessCodeTests.CodeShouldNotUseDynamic
    public object Untyped(dynamic value) => value.Name;

    // ✗ BusinessCodeTests.AsyncMethodsShouldReturnATask
    public async void Forgotten() => await Task.Delay(1);

    // ✗ BusinessCodeTests.NullShouldNotPassAsAValue
    public string Missing() => null!;
}

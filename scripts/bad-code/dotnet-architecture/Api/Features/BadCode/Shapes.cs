namespace {{PROJECT_NAMESPACE}}.Features.BadCode;

// ✗ BusinessCodeTests.CodeShouldNotBeSharedByInheritance
public abstract class BadCodeBase
{
    // ✗ BusinessCodeTests.SettersShouldBePrivate
    public string Status { get; set; } = "";
}

// ✗ BusinessCodeTests.MethodsOnlyTheirOwnClassCallsShouldBePrivate
public static class BadCodeSteps
{
    public static int Second(int size) => size * 2;

    public static int First(int size) => Second(size) + 1;
}

// ✗ BusinessCodeTests.AsyncMethodsShouldTakeACancellationToken
public static class BadCodeWaiting
{
    public static Task WaitAsync() => Task.CompletedTask;
}

// ✗ BusinessCodeTests.DependenciesShouldBeNamedInTheConstructor
public sealed class BadCodeLocator(IServiceProvider provider) : BadCodeBase
{
    public object? Clock() => provider.GetService(typeof(TimeProvider));
}

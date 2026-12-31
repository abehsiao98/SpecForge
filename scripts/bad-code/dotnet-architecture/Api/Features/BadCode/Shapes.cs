using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;

namespace {{PROJECT_NAMESPACE}}.Features.BadCode;

// ✗ BusinessCodeTests.CodeShouldNotBeSharedByInheritance
internal abstract class BadCodeBase
{
    // ✗ BusinessCodeTests.SettersShouldBePrivate
    public string Status { get; set; } = "";
}

// ✗ BusinessCodeTests.MethodsOnlyTheirOwnClassCallsShouldBePrivate
internal static class BadCodeSteps
{
    public static int Second(int size) => size * 2;

    public static int First(int size) => Second(size) + 1;
}

// The same, where an interface asks for only the other method.
internal sealed class BadCodeEndpoint : IEndpointModule
{
    public void MapEndpoints(IEndpointRouteBuilder app) => Reads(app);

    public static void Reads(IEndpointRouteBuilder app) => _ = app.DataSources.Count;
}

// The same in a record, whose interface the compiler writes.
internal sealed record BadCodePrice(int Amount)
{
    public static int Rounded(int amount) => amount + 1;

    public int Total => Rounded(Amount);
}

// ✗ BusinessCodeTests.InterfacesShouldHaveMoreThanOneClass
internal interface IBadCodeSize
{
    int Size { get; }
}

internal sealed class BadCodeSize : IBadCodeSize
{
    public int Size => 1;
}

// ✗ BusinessCodeTests.AsyncMethodsShouldTakeACancellationToken
internal static class BadCodeWaiting
{
    public static Task WaitAsync() => Task.CompletedTask;
}

// ✗ BusinessCodeTests.DependenciesShouldBeNamedInTheConstructor
internal sealed class BadCodeLocator(IServiceProvider provider) : BadCodeBase
{
    public object? Clock() => provider.GetService(typeof(TimeProvider));
}

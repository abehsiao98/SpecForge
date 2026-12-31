namespace {{PROJECT_NAMESPACE}}.Features.BadCode;

// ✗ BusinessCodeTests.CodeShouldNotBeSharedByInheritance
public abstract class BadCodeBase
{
    // ✗ BusinessCodeTests.SettersShouldBePrivate
    public string Status { get; set; } = "";
}

// ✗ BusinessCodeTests.DependenciesShouldBeNamedInTheConstructor
public sealed class BadCodeLocator(IServiceProvider provider) : BadCodeBase
{
    public object? Clock() => provider.GetService(typeof(TimeProvider));
}

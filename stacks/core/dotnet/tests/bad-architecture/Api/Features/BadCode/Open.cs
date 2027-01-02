using {{PROJECT_NAMESPACE}}.Infrastructure.Routing;

namespace {{PROJECT_NAMESPACE}}.Features.BadCode;

// ✗ SealedTests.ClassesAreSealedUnlessAbstract
internal class BadCodeOpen
{
    public int Size { get; } = 1;
}

internal sealed class BadCodeClosed : BadCodeOpen
{
    public int Weight { get; } = 2;
}

// ✗ SettingsTests.BusinessCodeShouldNotReadTheConfiguration
internal sealed class BadCodeSettings(IConfiguration configuration)
{
    public string? Read() => configuration["x"];
}

internal sealed class BadCodeAnswer : IEndpointModule
{
    // ✗ EndpointContractTests.EndpointsReadAndAnswerContractTypes
    // ✗ EndpointContractTests.EndpointsTakeTheContractsParameters
    // ✗ EndpointContractTests.EndpointsAskForTheContractsLogin
    public void MapEndpoints(IEndpointRouteBuilder app) => app.MapGet("/bad-code", () => Task.CompletedTask).AllowAnonymous();
}

// ✗ SuppressionTests.CodeShouldNotSwitchWarningsOff
#pragma warning disable CA1822
internal sealed class BadCodeQuiet
{
    public int Size { get; } = 1;
}

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Routing;

/// <summary>
/// Implement per slice to register Minimal API endpoints.
/// Discovered automatically at startup — no need to touch Program.cs.
/// </summary>
public interface IEndpointModule
{
    void MapEndpoints(IEndpointRouteBuilder app);
}

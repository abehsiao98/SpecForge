namespace {{PROJECT_NAMESPACE}}.Infrastructure.Routing;

// Each slice registers its services and maps its endpoints here, so Program.cs never changes.
public interface IEndpointModule
{
    void AddServices(IServiceCollection services)
    {
    }

    void MapEndpoints(IEndpointRouteBuilder app);
}

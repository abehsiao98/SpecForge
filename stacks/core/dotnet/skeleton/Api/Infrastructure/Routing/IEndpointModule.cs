namespace {{PROJECT_NAMESPACE}}.Infrastructure.Routing;

public interface IEndpointModule
{
    void AddServices(IServiceCollection services)
    {
    }

    void MapEndpoints(IEndpointRouteBuilder app);
}

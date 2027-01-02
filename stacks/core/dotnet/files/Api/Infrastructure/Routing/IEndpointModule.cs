namespace {{PROJECT_NAMESPACE}}.Infrastructure.Routing;

internal interface IEndpointModule
{
    void AddServices(IServiceCollection services)
    {
    }

    void MapEndpoints(IEndpointRouteBuilder app);
}

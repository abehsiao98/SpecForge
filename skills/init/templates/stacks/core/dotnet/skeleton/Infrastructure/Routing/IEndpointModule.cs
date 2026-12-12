namespace {{PROJECT_NAMESPACE}}.Infrastructure.Routing;

public interface IEndpointModule
{
    void MapEndpoints(IEndpointRouteBuilder app);
}

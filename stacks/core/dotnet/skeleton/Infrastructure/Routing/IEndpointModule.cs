namespace {{PROJECT_NAMESPACE}}.Infrastructure.Routing;

// A slice registers its own services (its handlers) and maps its endpoints here, so a new feature
// only adds files and Program.cs stays as it is.
public interface IEndpointModule
{
    void AddServices(IServiceCollection services)
    {
    }

    void MapEndpoints(IEndpointRouteBuilder app);
}

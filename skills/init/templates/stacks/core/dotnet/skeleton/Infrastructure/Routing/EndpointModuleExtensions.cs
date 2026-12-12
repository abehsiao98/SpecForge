namespace {{PROJECT_NAMESPACE}}.Infrastructure.Routing;

public static class EndpointModuleExtensions
{
    public static IEndpointRouteBuilder MapEndpointModules(this IEndpointRouteBuilder app)
    {
        var moduleTypes = typeof(Program).Assembly.GetExportedTypes()
            .Where(t => typeof(IEndpointModule).IsAssignableFrom(t)
                     && t is { IsAbstract: false, IsInterface: false })
            .OrderBy(t => t.FullName);

        foreach (var moduleType in moduleTypes)
        {
            if (Activator.CreateInstance(moduleType) is IEndpointModule module)
            {
                module.MapEndpoints(app);
            }
        }

        return app;
    }
}

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Routing;

public static class EndpointModuleExtensions
{
    public static IServiceCollection AddEndpointModules(this IServiceCollection services)
    {
        foreach (var module in Modules())
        {
            module.AddServices(services);
        }

        return services;
    }

    public static IEndpointRouteBuilder MapEndpointModules(this IEndpointRouteBuilder app)
    {
        foreach (var module in Modules())
        {
            module.MapEndpoints(app);
        }

        return app;
    }

    private static IEnumerable<IEndpointModule> Modules()
    {
        var moduleTypes = typeof(Program).Assembly.GetExportedTypes()
            .Where(t => typeof(IEndpointModule).IsAssignableFrom(t)
                     && t is { IsAbstract: false, IsInterface: false })
            .OrderBy(t => t.FullName);

        foreach (var moduleType in moduleTypes)
        {
            if (Activator.CreateInstance(moduleType) is IEndpointModule module)
            {
                yield return module;
            }
        }
    }
}

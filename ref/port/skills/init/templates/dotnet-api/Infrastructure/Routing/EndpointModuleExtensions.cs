namespace {{PROJECT_NAMESPACE}}.Infrastructure.Routing;

public static class EndpointModuleExtensions
{
    /// <summary>
    /// Scans the entry assembly for <see cref="IEndpointModule"/> implementations
    /// and invokes MapEndpoints on each. Slice endpoints are auto-discovered —
    /// adding a new feature never requires modifying Program.cs.
    /// </summary>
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

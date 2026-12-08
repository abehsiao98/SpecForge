using Reqnroll;
using Testcontainers.PostgreSql;

namespace {{PROJECT_NAMESPACE}}.Tests.Hooks;

[Binding]
public static class ContainerHooks
{
    public static string ConnectionString { get; private set; } = string.Empty;
    private static PostgreSqlContainer? _container;

    [BeforeTestRun]
    public static async Task StartContainer()
    {
        _container = new PostgreSqlBuilder("postgres:17")
            .Build();

        await _container.StartAsync();
        ConnectionString = _container.GetConnectionString();
    }

    [AfterTestRun]
    public static async Task StopContainer()
    {
        if (_container is not null)
        {
            await _container.DisposeAsync();
        }
    }
}

using Reqnroll;
using Testcontainers.MsSql;

namespace {{PROJECT_NAMESPACE}}.Tests.Hooks;

[Binding]
public static class ContainerHooks
{
    public static string ConnectionString { get; private set; } = string.Empty;
    private static MsSqlContainer? _container;

    [BeforeTestRun]
    public static async Task StartContainer()
    {
        _container = new MsSqlBuilder("mcr.microsoft.com/mssql/server:2022-latest")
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

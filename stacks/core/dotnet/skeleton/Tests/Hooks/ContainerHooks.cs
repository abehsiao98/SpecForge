using System.Text.RegularExpressions;
using Reqnroll;
using Testcontainers.PostgreSql;

namespace {{PROJECT_NAMESPACE}}.Tests.Hooks;

[Binding]
public static partial class ContainerHooks
{
    public static string ConnectionString { get; private set; } = string.Empty;
    private static PostgreSqlContainer? _container;

    [GeneratedRegex(@"^\s*image:\s*(postgres:\S+)\s*$")]
    private static partial Regex PostgresImage();

    [BeforeTestRun]
    public static async Task StartContainer()
    {
        _container = new PostgreSqlBuilder(DevelopmentImage()).Build();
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

    // The development database's image (compose.yaml), so the tests and `just dev` run one PostgreSQL.
    private static string DevelopmentImage()
    {
        for (var directory = new DirectoryInfo(AppContext.BaseDirectory); directory is not null; directory = directory.Parent)
        {
            var compose = Path.Combine(directory.FullName, "compose.yaml");
            if (File.Exists(compose))
            {
                var image = File.ReadLines(compose).Select(line => PostgresImage().Match(line)).FirstOrDefault(match => match.Success)
                    ?? throw new InvalidOperationException("compose.yaml names no postgres image.");
                return image.Groups[1].Value;
            }
        }
        throw new InvalidOperationException("No compose.yaml above the test output.");
    }
}

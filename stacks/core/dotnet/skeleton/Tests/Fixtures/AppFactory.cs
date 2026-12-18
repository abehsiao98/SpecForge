using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Tests.Hooks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Time.Testing;

namespace {{PROJECT_NAMESPACE}}.Tests.Fixtures;

public sealed class AppFactory : WebApplicationFactory<Program>
{
    // The app's clock, one per scenario: 現在時間是… sets it (ClockSteps). Until then it stands at
    // 2000-01-01T00:00Z, so a scenario does not turn red once a date in it has passed.
    public FakeTimeProvider Clock { get; } = new();

    // Host configuration reaches Program.cs before Build() and outranks a developer's .env.
    protected override IHost CreateHost(IHostBuilder builder)
    {
        builder.ConfigureHostConfiguration(config => config.AddInMemoryCollection(
            new Dictionary<string, string?>
            {
                [HostDefaults.EnvironmentKey] = Environments.Development,
                ["CORS_ORIGIN"] = "http://localhost:3000",
            }));
        return base.CreateHost(builder);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureAppConfiguration((_, config) =>
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = ContainerHooks.ConnectionString,
            }));

        builder.ConfigureServices(services =>
        {
            var descriptor = services.SingleOrDefault(
                d => d.ServiceType == typeof(DbContextOptions<AppDbContext>));

            if (descriptor is not null)
            {
                services.Remove(descriptor);
            }

            services.AddDbContext<AppDbContext>(options =>
                options.UseNpgsql(ContainerHooks.ConnectionString));

            services.Replace(ServiceDescriptor.Singleton<TimeProvider>(Clock));
        });
    }
}

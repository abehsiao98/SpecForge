using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Tests.Hooks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace {{PROJECT_NAMESPACE}}.Tests.Fixtures;

// Content root: WebApplicationFactory searches upward for a *.sln (throws if none, so keep
// DotnetApi.sln) and derives "<sln dir>/DotnetApi", which does not exist because the csproj sits
// next to the sln. Point it at the test output instead; appsettings.json is copied there.
public sealed class AppFactory : WebApplicationFactory<Program>
{
    // Pin what Program.cs reads before Build(): ConfigureAppConfiguration below only lands after
    // Build(). Host configuration reaches Program.cs through args, which outrank environment
    // variables, so a developer's .env (loaded by `just`) cannot change what the tests see.
    protected override IHost CreateHost(IHostBuilder builder)
    {
        ArgumentNullException.ThrowIfNull(builder);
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
        ArgumentNullException.ThrowIfNull(builder);
        builder.UseContentRoot(AppContext.BaseDirectory);

        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = ContainerHooks.ConnectionString,
            });
        });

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
        });
    }
}

using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace {{PROJECT_NAMESPACE}}.AcceptanceHost;

// The app itself, with the tests' settings and clock. In Development it applies its migrations.
internal sealed class TestedApi(IReadOnlyDictionary<string, string?> settings, TimeProvider clock)
    : WebApplicationFactory<Program>
{
    protected override IHost CreateHost(IHostBuilder builder)
    {
        builder.ConfigureHostConfiguration(config => config.AddInMemoryCollection(
            settings.Append(new(HostDefaults.EnvironmentKey, Environments.Development))));
        return base.CreateHost(builder);
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // Again for the app: here they come after appsettings.Development.json.
        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(settings));
        builder.ConfigureTestServices(services => services.Replace(ServiceDescriptor.Singleton(clock)));
    }
}

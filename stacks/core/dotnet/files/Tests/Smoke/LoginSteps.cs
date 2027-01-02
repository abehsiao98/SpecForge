using System.Buffers.Text;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using {{PROJECT_NAMESPACE}}.Infrastructure.Settings;
using {{PROJECT_NAMESPACE}}.Tests.Fixtures;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Reqnroll;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

// security.md G-8: never edit this class or specs/baseline/ to make a test pass.
[Binding]
public sealed class LoginSteps(AppFactory factory, ResponseContext context) : IDisposable
{
    private const string User = "user-4711";
    private const string AnotherKey = "another-key-of-at-least-32-characters";
    private WebApplicationFactory<Program>? _probeApp;

    private static long InAnHour => DateTimeOffset.UtcNow.AddHours(1).ToUnixTimeSeconds();

    private static long JustNow => DateTimeOffset.UtcNow.AddSeconds(-2).ToUnixTimeSeconds();

    public void Dispose() => _probeApp?.Dispose();

    [Given(@"an API the contract does not open to everyone")]
    public void GivenAnApiTheContractDoesNotOpen() =>
        _probeApp = factory.WithWebHostBuilder(builder =>
            builder.ConfigureServices(services => services.AddTransient<IStartupFilter, LoginProbeEndpoint>()));

    [Given(@"the core runs in production without a login key")]
    public void GivenTheCoreRunsInProduction()
    {
        _probeApp?.Dispose();
        _probeApp = new ProductionApp(loginKey: null);
    }

    [Then(@"the core should refuse to start in production with the development login key, naming ""([^""]*)""")]
    public static void ThenTheCoreShouldRefuseToStart(string name)
    {
        using var app = new ProductionApp(AppSettings.DevelopmentJwtKey);
        Assert.Contains(name, Assert.ThrowsAny<Exception>(app.CreateClient).Message, StringComparison.Ordinal);
    }

    [When(@"I call it with a valid token of ""([^""]*)""")]
    public Task WhenICallItWithAValidTokenOf(string user) => Call(Signed(Claims(user, InAnHour)));

    [When(@"I call it as a user who may not do it")]
    public Task WhenICallItAsAUserWhoMayNot() => Call(Signed(Claims(User, InAnHour)), LoginProbeEndpoint.Refused);

    [When(@"I call it with (no token|a token .+)")]
    public Task WhenICallItWith(string token) => Call(token switch
    {
        "no token" => null,
        "a token signed with another key" => Signed(Claims(User, InAnHour), AnotherKey),
        "a token changed after it was signed" => Changed(),
        "a token that is not signed" => $"{Encoded(new { alg = "none", typ = "JWT" })}.{Encoded(Claims(User, InAnHour))}.",
        "a token issued by another system" => Signed(new { iss = "another-system", aud = AppSettings.JwtParty, sub = User, exp = InAnHour }),
        "a token meant for another system" => Signed(new { iss = AppSettings.JwtParty, aud = "another-system", sub = User, exp = InAnHour }),
        "a token that has just expired" => Signed(Claims(User, JustNow)),
        "a token that never expires" => Signed(new { iss = AppSettings.JwtParty, aud = AppSettings.JwtParty, sub = User }),
        "a token that names no user" => Signed(new { iss = AppSettings.JwtParty, aud = AppSettings.JwtParty, exp = InAnHour }),
        _ => throw new ArgumentOutOfRangeException(nameof(token), token, "No such token"),
    });

    private static object Claims(string user, long expiry) =>
        new { iss = AppSettings.JwtParty, aud = AppSettings.JwtParty, sub = user, exp = expiry };

    private static string Signed(object claims, string key = AppSettings.DevelopmentJwtKey)
    {
        var content = $"{Encoded(new { alg = "HS256", typ = "JWT" })}.{Encoded(claims)}";
        var signature = HMACSHA256.HashData(Encoding.UTF8.GetBytes(key), Encoding.UTF8.GetBytes(content));
        return $"{content}.{Base64Url.EncodeToString(signature)}";
    }

    private static string Changed()
    {
        var parts = Signed(Claims(User, InAnHour)).Split('.');
        return $"{parts[0]}.{Encoded(Claims("someone-else", InAnHour))}.{parts[2]}";
    }

    private static string Encoded(object value) => Base64Url.EncodeToString(JsonSerializer.SerializeToUtf8Bytes(value));

    private async Task Call(string? token, string path = LoginProbeEndpoint.Path)
    {
        var app = _probeApp ?? throw new InvalidOperationException("No API: the Given did not run");
        using var request = new HttpRequestMessage(HttpMethod.Get, path);
        request.Headers.Authorization = token is null ? null : new AuthenticationHeaderValue("Bearer", token);
        context.Response = await app.CreateClient().SendAsync(request);
        context.Body = await context.Response.Content.ReadAsStringAsync();
    }

    // Production runs no migration when it starts, and the probes never ask the database.
    private sealed class ProductionApp(string? loginKey) : WebApplicationFactory<Program>
    {
        protected override IHost CreateHost(IHostBuilder builder)
        {
            builder.ConfigureHostConfiguration(config => config.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    [HostDefaults.EnvironmentKey] = Environments.Production,
                    ["ConnectionStrings:DefaultConnection"] = "Host=localhost",
                    ["CORS_ORIGIN"] = "http://localhost:3000",
                    ["JWT_KEY"] = loginKey,
                }.Where(setting => setting.Value is not null)));
            builder.ConfigureServices(services => services.AddTransient<IStartupFilter, LoginProbeEndpoint>());
            return base.CreateHost(builder);
        }
    }
}

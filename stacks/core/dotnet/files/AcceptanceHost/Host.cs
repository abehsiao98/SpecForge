using System.Globalization;
using Npgsql;

namespace {{PROJECT_NAMESPACE}}.AcceptanceHost;

// The core as packages/acceptance tests it, from outside: the app itself on a database of its own,
// with a clock the tests set. Program.cs has no such switch.
internal static class Host
{
    private static async Task Main()
    {
        var clock = new SettableClock();
        await using var api = new TestedApi(
            new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = ConnectionString(new Uri(Required("ACCEPTANCE_DATABASE"))),
                ["CORS_ORIGIN"] = Required("ACCEPTANCE_WEB_ORIGIN"),
                // The tests send far more in a second than a person does.
                ["RATE_LIMIT_PER_SECOND"] = "1000000",
            },
            clock);
        api.UseKestrel(Port("ACCEPTANCE_PORT"));
        api.StartServer();

        var builder = WebApplication.CreateSlimBuilder();
        builder.Logging.ClearProviders();
        await using var time = builder.Build();
        time.MapPost("/", (DateTimeOffset now) =>
        {
            clock.Set(now);
            return Results.NoContent();
        });
        await time.RunAsync($"http://127.0.0.1:{Port("ACCEPTANCE_CLOCK_PORT")}");
    }

    private static string Required(string name) =>
        Environment.GetEnvironmentVariable(name)
        ?? throw new InvalidOperationException($"{name} is not set: run just accept core");

    private static int Port(string name) => int.Parse(Required(name), CultureInfo.InvariantCulture);

    private static string ConnectionString(Uri url)
    {
        var user = url.UserInfo.Split(':', 2);
        return new NpgsqlConnectionStringBuilder
        {
            Host = url.Host,
            Port = url.Port,
            Database = url.AbsolutePath.TrimStart('/'),
            Username = Uri.UnescapeDataString(user[0]),
            Password = Uri.UnescapeDataString(user[^1]),
        }.ConnectionString;
    }
}

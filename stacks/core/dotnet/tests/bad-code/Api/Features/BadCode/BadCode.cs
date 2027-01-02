using System.Text; // ✗ IDE0005
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data.Entities;

namespace {{PROJECT_NAMESPACE}}.Features.BadCode;

internal sealed class BadCode(AppDbContext db)
{
    private readonly object _gate = new object(); // ✗ IDE0330

    public async Task SwallowAsync(CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch // ✗ CA1031
        {
        }
    }

    public int BlocksOnResult() => db.SaveChangesAsync().Result; // ✗ RS0030

    public void BlocksOnWait() => db.SaveChangesAsync().Wait(); // ✗ RS0030

    public int BlocksOnAwaiter() => db.SaveChangesAsync().GetAwaiter().GetResult(); // ✗ RS0030

    public void BlocksForAWhile() => db.SaveChangesAsync().Wait(1000); // ✗ RS0030

    public void BlocksOnAll() => Task.WaitAll(db.SaveChangesAsync()); // ✗ RS0030

    public int BlocksOnConfigured() => db.SaveChangesAsync().ConfigureAwait(false).GetAwaiter().GetResult(); // ✗ RS0030

    public int BlocksOnSave() => db.SaveChanges(true); // ✗ RS0030

    public async Task SyncInAsync(CancellationToken ct)
    {
        await Task.Delay(1, ct);
        db.SaveChanges(); // ✗ CA1849
    }

    public async Task ForgetsTokenAsync(CancellationToken ct) => await db.SaveChangesAsync(); // ✗ CA2016

    public async Task NotAwaitedAsync(CancellationToken ct)
    {
        db.SaveChangesAsync(ct); // ✗ CS4014
        await Task.Delay(1, ct);
    }

    public async void Forgotten() => await db.SaveChangesAsync(); // ✗ S3168

    public Task<int> ClearsAsync(CancellationToken ct) => db.Set<ProbeItemRow>().ExecuteDeleteAsync(ct); // ✗ RS0030

    public Task RunsOnAsync(CancellationToken ct) => Task.Run(() => db.SaveChangesAsync(ct), ct); // ✗ RS0030

    public static void OpenCookie(HttpResponse response) => response.Cookies.Append("session", "x"); // ✗ RS0030

    public static void OpenCors(HttpResponse response) => response.Headers.AccessControlAllowOrigin = "*"; // ✗ RS0030

    public static object SendsAway(string next) => TypedResults.Redirect(next); // ✗ RS0030

    public static string Blocks(string path) => File.ReadAllText(path); // ✗ RS0030

    public static void Stops() => Environment.Exit(1); // ✗ RS0030

    public List<string> Tags { get; } = []; // ✗ CA1002

    public string[] Names { get; } = []; // ✗ CA1819

    public int Count; // ✗ CA1051

    public void Prints() => Console.WriteLine("x"); // ✗ RS0030

    public Guid RandomKey() => Guid.NewGuid(); // ✗ RS0030

    public int WeakRandom() => new Random().Next(); // ✗ CA5394

    public void TooGeneral() => throw new Exception("x"); // ✗ CA2201

    public string Tail(string value)
    {
        return value.Substring(1); // ✗ IDE0057
    }

    public string Last(string[] list)
    {
        return list[list.Length - 1]; // ✗ IDE0056
    }

    public string Pick(string? value) => value != null ? value : "none"; // ✗ IDE0029

    public int? Size(string? value) => value == null ? null : value.Length; // ✗ IDE0031

    public string? First(List<string> list) => list.Where(x => x == "a").FirstOrDefault(); // ✗ IDE0120

    public bool Matches(string value) => Regex.IsMatch(value, "^a+$"); // ✗ SYSLIB1045

    public int Parse(string value)
    {
        int result; // ✗ IDE0018
        return int.TryParse(value, out result) ? result : 0;
    }

    public string Read(string path)
    {
        using (var reader = new StreamReader(path)) // ✗ IDE0063
        {
            return reader.ReadToEnd();
        }
    }

    public void Guard(string? value)
    {
        if (value == null) // ✗ CA1510
        {
            throw new ArgumentNullException(nameof(value));
        }
    }

    public string Kind(int size) => size > 9 ? "big" : size > 5 ? "middle" : "small"; // ✗ S3358

    public int Deep(int[] sizes, bool counts)
    {
        int total = 0; // ✗ IDE0007
        if (counts)
        {
            foreach (var size in sizes)
            {
                if (size > 1)
                {
                    total += size;
                    while (total > 9) // ✗ S134
                    {
                        total -= 9;
                    }
                }
            }
        }

        return total;
    }

    public static DateTime UtcDay(DateTimeOffset time) => time.Date; // ✗ RS0030

    public static DateOnly UtcToday(DateTimeOffset time) => DateOnly.FromDateTime(time.UtcDateTime); // ✗ RS0030

    public static DateOnly OffsetToday(DateTimeOffset time) => DateOnly.FromDateTime(time.DateTime); // ✗ RS0030

    public static void Unwritten() => throw new NotImplementedException(); // ✗ RS0030

    public static DateTimeOffset ServerClock() => DateTimeOffset.UtcNow; // ✗ RS0030

    public static DateTime ServerToday() => DateTime.Today; // ✗ RS0030

    public static DateTimeOffset ServerTime(TimeProvider clock) => clock.GetLocalNow(); // ✗ RS0030

    public static TimeZoneInfo ServerZone() => TimeZoneInfo.Local; // ✗ RS0030

    public static DateTime Universal(DateTime time) => time.ToUniversalTime(); // ✗ RS0030

    public static DateTime Converted(DateTime time, TimeZoneInfo zone) => TimeZoneInfo.ConvertTime(time, zone); // ✗ RS0030

    public static DateTimeOffset NoOffset(DateTime time) => new DateTimeOffset(time); // ✗ RS0030

    public static bool ReadsTime(string text, out DateTimeOffset time) => DateTimeOffset.TryParse(text, out time); // ✗ RS0030

    public object RawRows(string text) => db.Set<ProbeItemRow>().FromSqlRaw(text); // ✗ RS0030

    public object RawQuery(string text) => db.Database.SqlQueryRaw<int>(text); // ✗ RS0030

    public int RawSql(string text) => db.Database.ExecuteSqlRaw(text); // ✗ RS0030

    public Task<int> RawSqlAsync(string text, CancellationToken ct) => db.Database.ExecuteSqlRawAsync(text, ct); // ✗ RS0030

    public Task<int> UpdatesAsync(CancellationToken ct) => db.Set<ProbeItemRow>().ExecuteUpdateAsync(set => set.SetProperty(row => row.Name, "x"), ct); // ✗ RS0030

    public static string? ReadsSetting() => Environment.GetEnvironmentVariable("X"); // ✗ RS0030

    public static IResult Undeclared() => Results.NoContent(); // ✗ RS0030

    public static void Bundled([AsParameters] string size) => _ = size; // ✗ RS0030

    public static object OwnClient() => new HttpClient(); // ✗ RS0030

    public static object OwnConnection(string settings) => new Npgsql.NpgsqlConnection(settings); // ✗ RS0030

    public object BorrowedConnection() => db.Database.GetDbConnection(); // ✗ RS0030

    public void Locks()
    {
        lock (_gate)
        {
            db.ChangeTracker.Clear();
        }
    }
}

public static class Outside // ✗ CA1515
{
    public static int One => 1;
}

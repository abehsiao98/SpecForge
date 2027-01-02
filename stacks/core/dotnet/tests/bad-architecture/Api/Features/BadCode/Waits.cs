using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace {{PROJECT_NAMESPACE}}.Features.BadCode;

internal sealed class BadCodeWaits(AppDbContext db)
{
    // ✗ BusinessCodeTests.StaticStateShouldNotChange
    private static readonly Dictionary<string, int> Seen = [];

    // ✗ BusinessCodeTests.AsyncWorkShouldBeAwaited
    public void Forgets(CancellationToken ct) => _ = db.SaveChangesAsync(ct);

    // ✗ BusinessCodeTests.EntitiesShouldChangeThroughTheirMethods
    public void Overwrites(object row, object other) => db.Entry(row).CurrentValues.SetValues(other);

    // ✗ BusinessCodeTests.SecretsShouldStayOutOfTheLog
    public const string LoginMessage = "Login with {Password}";

    public async Task<bool> SavesAsync(string key, CancellationToken ct)
    {
        try
        {
            Seen[key] = await db.SaveChangesAsync(ct);
            return true;
        }
        // ✗ BusinessCodeTests.DatabaseErrorsShouldReachTheHandler
        catch (DbUpdateException)
        {
            return false;
        }
    }
}

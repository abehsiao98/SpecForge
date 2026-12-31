using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace {{PROJECT_NAMESPACE}}.Features.BadCode;

public sealed class BadCodeWaits(AppDbContext db)
{
    // ✗ BusinessCodeTests.StaticStateShouldNotChange
    private static readonly Dictionary<string, int> Seen = [];

    // ✗ BusinessCodeTests.AsyncWorkShouldBeAwaited
    public void Forgets(CancellationToken ct) => _ = db.SaveChangesAsync(ct);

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

using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.BadMail;

// Not one of the template's files: held to the rules of a feature.
internal sealed class BadMailSender(AppDbContext db)
{
    // ✗ BusinessCodeTests.StaticStateShouldNotChange
    private static readonly Dictionary<string, int> Sent = [];

    // ✗ BusinessCodeTests.SettersShouldBePrivate
    public string From { get; set; } = "";

    // ✗ BusinessCodeTests.AsyncWorkShouldBeAwaited
    public void Forgets(CancellationToken ct) => _ = db.SaveChangesAsync(ct);

    // ✗ BusinessCodeTests.NullShouldNotPassAsAValue
    public static string Named(Type? type) => $"寄出! {type!.Name}";

    public async Task<bool> SavesAsync(CancellationToken ct)
    {
        try
        {
            Sent[From] = await db.SaveChangesAsync(ct);
            return true;
        }
        // ✗ BusinessCodeTests.DatabaseErrorsShouldReachTheHandler
        catch (DbUpdateException)
        {
            return false;
        }
    }
}

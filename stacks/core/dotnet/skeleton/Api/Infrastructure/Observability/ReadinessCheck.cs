using System.Data.Common;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Observability;

// /health/ready's database check. Its result is reused for a second, so a probe that keeps calling
// reaches the database at most once a second.
public sealed class ReadinessCheck(IServiceScopeFactory scopes, TimeProvider time)
{
    private static readonly TimeSpan Reuse = TimeSpan.FromSeconds(1);
    private readonly Lock _gate = new();
    private Task<bool>? _check;
    private long _checkedAt;

    public Task<bool> IsReadyAsync()
    {
        lock (_gate)
        {
            if (_check is null || time.GetElapsedTime(_checkedAt) >= Reuse)
            {
                _checkedAt = time.GetTimestamp();
                _check = AnswersAsync();
            }

            return _check;
        }
    }

    // SELECT 1 on a pooled connection, as the requests run theirs: a database that is down fails it,
    // and so does a pool with no connection free (Timeout in the connection string).
    private async Task<bool> AnswersAsync()
    {
        await using var scope = scopes.CreateAsyncScope();
        try
        {
            await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.ExecuteSqlAsync($"SELECT 1");
            return true;
        }
        catch (DbException)
        {
            return false;
        }
    }
}

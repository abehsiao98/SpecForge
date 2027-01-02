using System.Data.Common;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Observability;

// Reused for a second, so a probe that keeps calling reaches the database at most once a second.
internal sealed partial class ReadinessCheck(IServiceScopeFactory scopes, TimeProvider time, ILogger<ReadinessCheck> logger)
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

    // On a pooled connection, as the requests run theirs: a pool with no connection free fails it too.
    private async Task<bool> AnswersAsync()
    {
        await using var scope = scopes.CreateAsyncScope();
        try
        {
            await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.ExecuteSqlAsync($"SELECT 1");
            return true;
        }
        catch (DbException exception)
        {
            LogNoAnswer(logger, exception);
            return false;
        }
    }

    [LoggerMessage(Level = LogLevel.Error, Message = "The database does not answer")]
    private static partial void LogNoAnswer(ILogger logger, Exception exception);
}

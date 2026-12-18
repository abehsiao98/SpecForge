using System.Diagnostics;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Observability;

// One JSON line per request, never with the query string, the body or credentials (security.md §6).
public sealed partial class RequestLog(RequestDelegate next, ILogger<RequestLog> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        ArgumentNullException.ThrowIfNull(context);
        context.TraceIdentifier = (Activity.Current?.TraceId ?? ActivityTraceId.CreateRandom()).ToHexString();
        context.Response.OnStarting(() =>
        {
            context.Response.Headers["X-Request-Id"] = context.TraceIdentifier;
            return Task.CompletedTask;
        });
        // The template, not the path, so no id lands in the log.
        var route = (context.GetEndpoint() as RouteEndpoint)?.RoutePattern.RawText;
        var start = Stopwatch.GetTimestamp();
        var failed = true;
        try
        {
            await next(context);
            failed = false;
        }
        finally
        {
            var status = failed ? StatusCodes.Status500InternalServerError : context.Response.StatusCode;
            var durationMs = Math.Round(Stopwatch.GetElapsedTime(start).TotalMilliseconds);
            if (route is not ("/health" or "/health/ready"))
            {
                LogRequest(logger, context.Request.Method, route, status, durationMs, context.TraceIdentifier);
            }
        }
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "{Method} {Route} {Status} {DurationMs} ms, trace {TraceId}")]
    private static partial void LogRequest(
        ILogger logger,
        string method,
        string? route,
        int status,
        double durationMs,
        string traceId);
}

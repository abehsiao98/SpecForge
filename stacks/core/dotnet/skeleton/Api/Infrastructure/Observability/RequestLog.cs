using System.Diagnostics;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Observability;

// The outermost middleware. The request's W3C trace id (32 hex digits) becomes its TraceIdentifier:
// the X-Request-Id header, the ProblemDetails `traceId` and the log's. Each request gets one JSON
// log line: method, route template, status, duration. Never the query string, the body or
// credentials, and nothing for the health checks, which a probe calls every few seconds.
public sealed partial class RequestLog(RequestDelegate next, ILogger<RequestLog> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        ArgumentNullException.ThrowIfNull(context);
        // Hosting started it for this request and never adopts the client's (IgnoreIncomingTraceContext);
        // with no activity (nothing listens), a random one of the same form.
        context.TraceIdentifier = (Activity.Current?.TraceId ?? ActivityTraceId.CreateRandom()).ToHexString();
        context.Response.OnStarting(() =>
        {
            context.Response.Headers["X-Request-Id"] = context.TraceIdentifier;
            return Task.CompletedTask;
        });
        // Routing runs before any middleware; the template, not the path, so no id lands in the log.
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
            // An exception past the exception handler (the response had started) ends the connection.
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

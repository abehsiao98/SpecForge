using System.Buffers;
using {{PROJECT_NAMESPACE}}.Infrastructure.Settings;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Http;

// A body over the limit is a 413. A connection closed while the client still sends takes the answer with
// it: the user would be told that the server cannot be reached. So the rest is let in first and thrown away.
internal sealed class BodyLimit(RequestDelegate next, IOptions<AppSettings> settings)
{
    // What may still be on its way when the answer is known; Kestrel stops reading there.
    public const long MaxLeftBytes = 16 * 1024 * 1024;

    private readonly long _limit = settings.Value.BodyLimitBytes;

    public async Task InvokeAsync(HttpContext context)
    {
        var request = context.Request;
        if (request.ContentLength > _limit || (HidesItsLength(context) && !await TryBufferAsync(context)))
        {
            await DiscardRestAsync(context);
            context.Response.Headers.Connection = "close";
            context.Response.StatusCode = StatusCodes.Status413PayloadTooLarge;
            return;
        }

        await next(context);
    }

    private static bool HidesItsLength(HttpContext context) =>
        context.Request.ContentLength is null
        // Health probes: nobody reads what they send, and held for each of them it would fill the memory.
        && context.GetEndpoint()?.Metadata.GetMetadata<DisableRateLimitingAttribute>() is null
        && context.Features.Get<IHttpRequestBodyDetectionFeature>()?.CanHaveBody == true;

    // False when it is over the limit.
    private async Task<bool> TryBufferAsync(HttpContext context)
    {
        var whole = new MemoryStream();
        var buffer = ArrayPool<byte>.Shared.Rent(16 * 1024);
        try
        {
            int read;
            while ((read = await context.Request.Body.ReadAsync(buffer, context.RequestAborted)) > 0)
            {
                if (whole.Length + read > _limit)
                {
                    return false;
                }

                await whole.WriteAsync(buffer.AsMemory(0, read), context.RequestAborted);
            }
        }
        finally
        {
            ArrayPool<byte>.Shared.Return(buffer);
        }

        whole.Position = 0;
        context.Request.Body = whole;
        return true;
    }

    private static async Task DiscardRestAsync(HttpContext context)
    {
        // Aborted when the request's time is up.
        try
        {
            await context.Request.Body.CopyToAsync(Stream.Null, context.RequestAborted);
        }
        catch (Exception exception) when (exception is OperationCanceledException or IOException)
        {
            // Too much or too slow: answered all the same, and the connection closes.
        }
    }
}

using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;

// Gives every ProblemDetails the contract's shape, whoever writes it: the exception handler, the
// status code pages (unknown route, bad JSON, 415, 413, 504), the rate limiter, the validation and
// Results.Problem.
public static class ProblemShape
{
    public static void Apply(ProblemDetailsContext context)
    {
        ArgumentNullException.ThrowIfNull(context);
        var problem = context.ProblemDetails;
        // The contract's ProblemDetails requires `type`; .NET's built-in defaults have none for 413/429.
        problem.Type ??= problem.Status switch
        {
            StatusCodes.Status413PayloadTooLarge => "https://tools.ietf.org/html/rfc9110#section-15.5.14",
            StatusCodes.Status429TooManyRequests => "https://tools.ietf.org/html/rfc6585#section-4",
            _ => "about:blank",
        };
        // RFC 9110's name for 413, as the type above names it; .NET still says "Payload Too Large".
        if (problem.Status == StatusCodes.Status413PayloadTooLarge)
        {
            problem.Title = "Content Too Large";
        }

        problem.Detail ??= ProblemTexts.For(problem.Status ?? StatusCodes.Status500InternalServerError);
        // The request's own trace id (RequestLog), not .NET's default: the whole W3C traceparent.
        problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;

        // `errors` keys are the contract's field names (JSON camelCase), not C# property names.
        if (problem is HttpValidationProblemDetails validation)
        {
            var renamed = validation.Errors.ToDictionary(
                e => string.Join('.', e.Key.Split('.').Select(JsonNamingPolicy.CamelCase.ConvertName)),
                e => e.Value,
                StringComparer.Ordinal);
            validation.Errors.Clear();
            foreach (var (key, messages) in renamed)
            {
                validation.Errors[key] = messages;
            }
        }
    }
}

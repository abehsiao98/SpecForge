using System.Text.Json;
using Microsoft.AspNetCore.Mvc;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;

public static class ProblemShape
{
    public static void Apply(ProblemDetailsContext context)
    {
        ArgumentNullException.ThrowIfNull(context);
        var problem = context.ProblemDetails;
        problem.Type ??= problem.Status switch
        {
            StatusCodes.Status413PayloadTooLarge => "https://tools.ietf.org/html/rfc9110#section-15.5.14",
            StatusCodes.Status429TooManyRequests => "https://tools.ietf.org/html/rfc6585#section-4",
            _ => "about:blank",
        };
        if (problem.Status == StatusCodes.Status413PayloadTooLarge)
        {
            problem.Title = "Content Too Large";
        }

        problem.Detail ??= ProblemTexts.For(problem.Status ?? StatusCodes.Status500InternalServerError);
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

namespace {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;

internal static class ProblemShape
{
    public static void Apply(ProblemDetailsContext context)
    {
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
    }
}

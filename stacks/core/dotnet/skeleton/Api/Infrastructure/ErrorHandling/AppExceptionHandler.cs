using {{PROJECT_NAMESPACE}}.Domain.Exceptions;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Npgsql;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;

// Every exception a request throws ends here: the business ones and the data conflicts become their
// ProblemDetails, anything else a logged 500 that leaks nothing (security.md §6).
public sealed partial class AppExceptionHandler(
    IProblemDetailsService problemDetailsService,
    ILogger<AppExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(httpContext);
        ArgumentNullException.ThrowIfNull(exception);

        var problemDetails = exception switch
        {
            NotFoundException => Problem(StatusCodes.Status404NotFound, exception.Message),
            ConflictException => Problem(StatusCodes.Status409Conflict, exception.Message),
            // The field messages say what is wrong; the detail is the fixed one (ProblemTexts).
            AppValidationException { Errors: var errors } => Problem(StatusCodes.Status400BadRequest, null, errors),
            // Development throws for a request it cannot bind (bad JSON, a wrong media type).
            BadHttpRequestException { StatusCode: var status } => Problem(status, null),
            // Before DbUpdateException, which it derives from.
            DbUpdateConcurrencyException => Problem(StatusCodes.Status409Conflict, ProblemTexts.Modified),
            // SaveChanges wraps the database's error; ExecuteUpdate, ExecuteDelete and ExecuteSql do not.
            DbUpdateException { InnerException: PostgresException database } update when IsConflict(database) =>
                Conflict(httpContext, database, update.Entries is [var entry, ..] ? entry.Metadata.Model : null),
            PostgresException database when IsConflict(database) =>
                Conflict(httpContext, database, httpContext.RequestServices.GetService<AppDbContext>()?.Model),
            _ => Unexpected(httpContext, exception),
        };

        httpContext.Response.StatusCode = problemDetails.Status ?? StatusCodes.Status500InternalServerError;
        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            Exception = exception,
            ProblemDetails = problemDetails,
        });
    }

    private static ProblemDetails Problem(int status, string? detail, IReadOnlyDictionary<string, string[]>? errors = null)
    {
        var problemDetails = new ProblemDetails { Status = status, Detail = detail };
        if (errors is not null)
        {
            problemDetails.Extensions["errors"] = errors;
        }

        return problemDetails;
    }

    private static bool IsConflict(PostgresException database) =>
        database.SqlState is PostgresErrorCodes.UniqueViolation or PostgresErrorCodes.ForeignKeyViolation;

    // The detail names no index and no value (security.md §6); the log gets the code and the
    // constraint, never the database's detail, which carries the row's values. A unique index of the
    // model may name the request field (ConflictFields).
    private ProblemDetails Conflict(HttpContext httpContext, PostgresException database, IModel? model)
    {
        LogConflict(logger, database.SqlState, database.ConstraintName, httpContext.TraceIdentifier);
        var field = database.SqlState == PostgresErrorCodes.UniqueViolation ? ConflictFields.Of(model, database.ConstraintName) : null;
        return Problem(
            StatusCodes.Status409Conflict,
            ProblemTexts.Conflict,
            field is null ? null : new Dictionary<string, string[]>(StringComparer.Ordinal) { [field] = [ProblemTexts.Taken] });
    }

    private ProblemDetails Unexpected(HttpContext httpContext, Exception exception)
    {
        LogUnexpected(logger, exception, httpContext.TraceIdentifier);
        return Problem(StatusCodes.Status500InternalServerError, null);
    }

    [LoggerMessage(Level = LogLevel.Information, Message = "Data conflict {Code} on {Constraint}, trace {TraceId}")]
    private static partial void LogConflict(ILogger logger, string? code, string? constraint, string traceId);

    [LoggerMessage(Level = LogLevel.Error, Message = "Unhandled exception, trace {TraceId}")]
    private static partial void LogUnexpected(ILogger logger, Exception exception, string traceId);
}

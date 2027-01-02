using {{PROJECT_NAMESPACE}}.Domain.Exceptions;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Npgsql;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;

// An unexpected exception's 500 does not say why: the reason is the log's, and can hold what is not the caller's.
internal sealed partial class AppExceptionHandler(
    IProblemDetailsService problemDetailsService,
    ILogger<AppExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var problemDetails = exception switch
        {
            NotFoundException => Problem(StatusCodes.Status404NotFound, exception.Message),
            ForbiddenException => Problem(StatusCodes.Status403Forbidden, exception.Message),
            ConflictException => Problem(StatusCodes.Status409Conflict, exception.Message),
            AppValidationException { Errors: var errors } => Problem(StatusCodes.Status400BadRequest, null, errors),
            BadHttpRequestException { StatusCode: var status } => Problem(status, null),
            DbUpdateConcurrencyException stale =>
                Problem(StatusCodes.Status409Conflict, stale.Entries.Select(entry => RowWrites.StaleTextOf(entry.Entity)).FirstOrDefault(told => told is not null) ?? ProblemTexts.Modified),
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

    // The log gets the code and the constraint, never the database's detail: it carries the row's values.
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

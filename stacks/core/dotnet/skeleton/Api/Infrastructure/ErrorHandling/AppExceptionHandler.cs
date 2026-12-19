using System.Text.Json;
using {{PROJECT_NAMESPACE}}.Domain.Exceptions;
using {{PROJECT_NAMESPACE}}.Infrastructure.Data;
using {{PROJECT_NAMESPACE}}.Infrastructure.Http;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Npgsql;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.ErrorHandling;

// An unexpected exception becomes a logged 500 that leaks nothing (security.md §6).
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
            AppValidationException { Errors: var errors } => Problem(StatusCodes.Status400BadRequest, null, errors),
            BadHttpRequestException { InnerException: JsonException json } => Problem(StatusCodes.Status400BadRequest, null, FieldErrors(json)),
            BadHttpRequestException { StatusCode: var status } => Problem(status, null),
            DbUpdateConcurrencyException => Problem(StatusCodes.Status409Conflict, ProblemTexts.Modified),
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

    // STJ's path ($.lines[1].name) is the contract's field path (lines[1].name).
    private static Dictionary<string, string[]>? FieldErrors(JsonException json)
    {
        var path = json.Path is ['$', .. var rest] ? rest.TrimStart('.') : "";
        if (json is MissingFieldsException missing)
        {
            return missing.Fields.ToDictionary(
                field => path.Length == 0 ? field : $"{path}.{field}",
                _ => new[] { ProblemTexts.Missing },
                StringComparer.Ordinal);
        }

        return path.Length == 0 ? null : new Dictionary<string, string[]>(StringComparer.Ordinal) { [path] = [ProblemTexts.Invalid] };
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

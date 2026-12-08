namespace {{PROJECT_NAMESPACE}}.Domain.Exceptions;

/// <summary>
/// Base exception for domain-level business rule violations.
/// Mapped to HTTP status codes by <see cref="AppExceptionHandler"/>.
/// </summary>
public abstract class AppException(string message) : Exception(message);

namespace {{PROJECT_NAMESPACE}}.Domain.Exceptions;

internal sealed class ConflictException(string message) : AppException(message);

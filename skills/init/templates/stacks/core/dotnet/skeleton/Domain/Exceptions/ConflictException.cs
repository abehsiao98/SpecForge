namespace {{PROJECT_NAMESPACE}}.Domain.Exceptions;

public sealed class ConflictException(string message) : AppException(message);

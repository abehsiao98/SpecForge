namespace {{PROJECT_NAMESPACE}}.Domain.Exceptions;

public sealed class NotFoundException(string message) : AppException(message);

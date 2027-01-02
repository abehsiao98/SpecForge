namespace {{PROJECT_NAMESPACE}}.Domain.Exceptions;

internal sealed class NotFoundException(string message) : AppException(message);

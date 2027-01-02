namespace {{PROJECT_NAMESPACE}}.Domain.Exceptions;

internal sealed class ForbiddenException(string message) : AppException(message);

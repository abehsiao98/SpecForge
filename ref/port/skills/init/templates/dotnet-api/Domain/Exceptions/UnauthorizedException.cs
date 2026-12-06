namespace {{PROJECT_NAMESPACE}}.Domain.Exceptions;

public sealed class UnauthorizedException(string message) : AppException(message);

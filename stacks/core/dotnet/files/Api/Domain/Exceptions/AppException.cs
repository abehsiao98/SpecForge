namespace {{PROJECT_NAMESPACE}}.Domain.Exceptions;

internal abstract class AppException(string message) : Exception(message);

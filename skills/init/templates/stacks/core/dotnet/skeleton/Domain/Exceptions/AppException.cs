namespace {{PROJECT_NAMESPACE}}.Domain.Exceptions;

public abstract class AppException(string message) : Exception(message);

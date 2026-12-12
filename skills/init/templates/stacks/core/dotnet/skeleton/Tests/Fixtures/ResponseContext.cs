namespace {{PROJECT_NAMESPACE}}.Tests.Fixtures;

/// <summary>
/// The last response of a scenario. Reqnroll injects one instance per scenario into every step
/// class that asks for it, so a When step in one class and a Then step in another see the same
/// response.
/// </summary>
public sealed class ResponseContext
{
    public HttpResponseMessage? Response { get; set; }

    public string Body { get; set; } = string.Empty;
}

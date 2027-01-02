namespace {{PROJECT_NAMESPACE}}.Tests.Fixtures;

public sealed class ResponseContext
{
    public HttpResponseMessage? Response { get; set; }

    public string Body { get; set; } = string.Empty;
}

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

public sealed class ConflictProbeRow
{
    public Guid Id { get; set; }

    public string Code { get; set; } = string.Empty;

    public Guid? ParentId { get; set; }
}

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

// A row of the conflict probe's own table (ConflictProbeContext): no business table is needed.
public sealed class ConflictProbeRow
{
    public Guid Id { get; set; }

    public string Code { get; set; } = string.Empty;

    public Guid? ParentId { get; set; }
}

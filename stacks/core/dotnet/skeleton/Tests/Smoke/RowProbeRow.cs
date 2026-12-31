namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

public sealed class RowProbeRow
{
    public Guid Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public RowProbeKind Kind { get; set; }

    public List<RowProbeKind> Kinds { get; set; } = [RowProbeKind.Special];

    public List<RowProbePart> Parts { get; set; } = [new() { InnerPart = new() }];

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public int Version { get; set; }
}

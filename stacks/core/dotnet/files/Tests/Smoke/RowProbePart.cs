namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

public sealed class RowProbePart
{
    public RowProbeKind PartKind { get; set; } = RowProbeKind.Special;

    public RowProbePart? InnerPart { get; set; }
}

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

// A row of the row probe's own table (RowProbeModel): no business table is needed. RowStamps fills
// its times and version.
public sealed class RowProbeRow
{
    public Guid Id { get; set; }

    public string Name { get; set; } = string.Empty;

    // Stored as text, as every enum is (DataConventions): the table's column is text.
    public RowProbeKind Kind { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public int Version { get; set; }
}

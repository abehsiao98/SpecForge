using {{PROJECT_NAMESPACE}}.Generated;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Data.Entities;

public sealed class ProbeItemRow
{
    public required Guid Id { get; init; }

    public required string Name { get; set; }

    public string? Note { get; set; }

    public required ProbeStatus Status { get; set; }

    public required int Quantity { get; set; }

    public required long Points { get; set; }

    public required double Ratio { get; set; }

    public required DateOnly DueDate { get; set; }

    public DateTimeOffset? RemindAt { get; set; }

    public required List<ProbeLineValue> Lines { get; set; }

    // Not in the contract: a response that sent the row as it is would leak it.
    public required string InternalNote { get; set; }

    public DateTimeOffset CreatedAt { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }

    public int Version { get; set; }

    public ProbeItem ToContract() => new()
    {
        Id = Id,
        Name = Name,
        Note = Note,
        Status = Status,
        Quantity = Quantity,
        Points = Points,
        Ratio = Ratio,
        DueDate = DueDate,
        RemindAt = RemindAt,
        Lines = [.. Lines.Select(line => new ProbeLine { Name = line.Name })],
        Version = Version,
        CreatedAt = CreatedAt,
        UpdatedAt = UpdatedAt,
    };
}

using System.Text.Json;
using {{PROJECT_NAMESPACE}}.Generated;
using {{PROJECT_NAMESPACE}}.Infrastructure.Http;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Data.Entities;

internal sealed class ProbeItemRow
{
    public required Guid Id { get; init; }

    public string Name { get; private set; } = "";

    public string? Note { get; private set; }

    public ProbeStatus Status { get; private set; }

    public int Quantity { get; private set; }

    public long Points { get; private set; }

    public double Ratio { get; private set; }

    public DateOnly DueDate { get; private set; }

    public DateTimeOffset? RemindAt { get; private set; }

    public ProbeStatus? NextStatus { get; private set; }

    // As the contract writes it.
    public string? Details { get; private set; }

    public List<ProbeLineValue> Lines { get; private set; } = [];

    // Not in the contract: a response that sent the row as it is would leak it.
    public string InternalNote { get; private set; } = "";

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public int Version { get; private set; }

    public static ProbeItemRow Create(ProbeItemInput input)
    {
        return new()
        {
            Id = Guid.CreateVersion7(),
            Name = input.Name,
            Note = input.Note,
            Status = input.Status,
            Quantity = input.Quantity,
            Points = input.Points,
            Ratio = input.Ratio,
            DueDate = input.DueDate,
            RemindAt = input.RemindAt,
            NextStatus = input.NextStatus,
            Details = DetailsOf(input.Details),
            Lines = LinesOf(input.Lines),
            InternalNote = "probe",
        };
    }

    public void Change(ProbeItemChange change)
    {
        Name = change.Name;
        Note = change.Note;
        Status = change.Status;
        Quantity = change.Quantity;
        Points = change.Points;
        Ratio = change.Ratio;
        DueDate = change.DueDate;
        RemindAt = change.RemindAt;
        NextStatus = change.NextStatus;
        Details = DetailsOf(change.Details);
        Lines = LinesOf(change.Lines);
    }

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
        NextStatus = NextStatus,
        Lines = [.. Lines.Select(line => new ProbeLine { Name = line.Name })],
        Details = Details is null ? null : JsonSerializer.Deserialize<ProbeDetails>(Details, ContractJson.Options),
        Reminder = RemindAt is { } at ? new ProbeReminder { At = at } : null,
        LineNames = [.. Lines.Select(line => line.Name)],
        Version = Version,
        CreatedAt = CreatedAt,
        UpdatedAt = UpdatedAt,
    };

    private static string? DetailsOf(ProbeDetails? details) =>
        details is null ? null : JsonSerializer.Serialize(details, ContractJson.Options);

    private static List<ProbeLineValue> LinesOf(IEnumerable<ProbeLine> lines) =>
        [.. lines.Select(line => new ProbeLineValue { Name = line.Name })];
}

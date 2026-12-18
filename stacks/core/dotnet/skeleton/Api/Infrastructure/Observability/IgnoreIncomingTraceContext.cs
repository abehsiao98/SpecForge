using System.Diagnostics;

namespace {{PROJECT_NAMESPACE}}.Infrastructure.Observability;

// Hosting reads a request's trace context through this propagator: reading none, every request
// starts a trace of its own, so a client cannot pick the trace id. Outgoing calls still send theirs
// (HttpClient uses DistributedContextPropagator.Current).
public sealed class IgnoreIncomingTraceContext : DistributedContextPropagator
{
    public override IReadOnlyCollection<string> Fields { get; } = [];

    public override void Inject(Activity? activity, object? carrier, PropagatorSetterCallback? setter)
    {
    }

    public override void ExtractTraceIdAndState(
        object? carrier,
        PropagatorGetterCallback? getter,
        out string? traceId,
        out string? traceState)
    {
        traceId = null;
        traceState = null;
    }

    public override IEnumerable<KeyValuePair<string, string?>>? ExtractBaggage(
        object? carrier,
        PropagatorGetterCallback? getter) => null;
}

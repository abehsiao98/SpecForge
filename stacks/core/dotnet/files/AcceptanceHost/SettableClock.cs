namespace {{PROJECT_NAMESPACE}}.AcceptanceHost;

// Can go back too, which FakeTimeProvider refuses: each example sets its own time.
internal sealed class SettableClock : TimeProvider
{
    private long _ticks = DateTimeOffset.UnixEpoch.Ticks;

    public void Set(DateTimeOffset now) => Interlocked.Exchange(ref _ticks, now.UtcTicks);

    public override DateTimeOffset GetUtcNow() => new(Interlocked.Read(ref _ticks), TimeSpan.Zero);
}

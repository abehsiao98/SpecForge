namespace {{PROJECT_NAMESPACE}}.Features.BadCode;

internal sealed class BadCodeOutside(HttpClient http)
{
    // ✗ BusinessCodeTests.RequestsShouldGoToOurAddresses
    public Task<string> AsksAsync(Uri address, CancellationToken ct) => http.GetStringAsync(address, ct);

    // ✗ BusinessCodeTests.FilesShouldBeNamedByUs
    public static Task<string> ReadsAsync(string name, CancellationToken ct) => File.ReadAllTextAsync(name, ct);
}

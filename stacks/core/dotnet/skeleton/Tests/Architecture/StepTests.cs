using System.Text.RegularExpressions;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Architecture;

// A step that checks nothing is green whatever the product does.
public sealed partial class StepTests
{
    [GeneratedRegex(@"\bcatch\b|\bAssert\.(True|False)\((true|false)\b|\b(PendingStepException|StepIsPending|Assert\.Skip\w*)\b|\b(Task\.Delay|Thread\.Sleep)\(")]
    private static partial Regex HidesTheAnswer();

    // From [Then(...)] to the brace that closes its method.
    [GeneratedRegex(@"^    \[Then\([\s\S]*?(^    \}$|^    [^\s\[].*;$|^ {8,}\S.*;$(?=\n(\n    \S|\})))", RegexOptions.Multiline)]
    private static partial Regex ThenStep();

    [GeneratedRegex(@"\{(\s|//.*)*\}\s*$")]
    private static partial Regex EmptyBody();

    [GeneratedRegex(@"\bif \(")]
    private static partial Regex Condition();

    [Fact]
    public void StepsShouldNotHideAFailure() =>
        Assert.Empty(StepFiles()
            .SelectMany(SuppressionTests.LinesOf)
            .Where(entry => HidesTheAnswer().IsMatch(entry.Line))
            .Select(entry => entry.Place));

    [Fact]
    public void ThenStepsShouldAlwaysCheck() =>
        Assert.Empty(StepFiles()
            .SelectMany(path => ThenStep().Matches(string.Join('\n', SuppressionTests.LinesOf(path).Select(entry => entry.Line)))
                .Where(step => EmptyBody().IsMatch(step.Value) || Condition().IsMatch(step.Value))
                .Select(step => $"{path}: {step.Value.Split('\n')[0].Trim()}")));

    private static IEnumerable<string> StepFiles() =>
        SuppressionTests.Sources().Where(path => path.StartsWith("Tests/", StringComparison.Ordinal)
            && !path.StartsWith("Tests/Architecture/", StringComparison.Ordinal));
}

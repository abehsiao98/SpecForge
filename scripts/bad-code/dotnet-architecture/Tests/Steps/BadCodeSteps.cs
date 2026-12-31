using Reqnroll;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Steps;

[Binding]
public sealed class BadCodeSteps
{
    // ✗ StepTests.ThenStepsShouldAlwaysCheck
    [Then("bad code: nothing")]
    public void ThenNothing()
    {
        // nothing
    }

    // ✗ StepTests.StepsShouldNotHideAFailure
    [Then("bad code: a constant")]
    public void ThenAConstant() => Assert.True(true);
}

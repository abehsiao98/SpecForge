using Microsoft.EntityFrameworkCore;

namespace {{PROJECT_NAMESPACE}}.Domain;

// ✗ SliceIsolationTests.DomainShouldNotKnowTheFrameworks
internal sealed class BadCodeRule(DbContext db)
{
    public bool Changed() => db.ChangeTracker.HasChanges();
}

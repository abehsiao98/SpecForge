using {{PROJECT_NAMESPACE}}.Infrastructure.Data;

namespace {{PROJECT_NAMESPACE}}.Domain;

// ✗ SliceIsolationTests.DomainShouldNotDependOnInfrastructure
internal sealed class BadCodeStore(AppDbContext db)
{
    public bool Changed() => db.ChangeTracker.HasChanges();
}

using {{PROJECT_NAMESPACE}}.Tests.Hooks;
using Npgsql;
using Reqnroll;
using Xunit;

namespace {{PROJECT_NAMESPACE}}.Tests.Smoke;

// security.md G-8: never edit this class or specs/baseline/ to make a test pass. Each query lists what
// breaks a convention in the migrated test database (ScenarioHooks has the app migrate it first).
[Binding]
public sealed class DataConventionSteps
{
    // Every schema but the database's own and the tests' probes; "__" starts the migration history's
    // name. A view is no table.
    private const string DataTables = """
        WITH data AS (
            SELECT table_schema, table_name FROM information_schema.tables
            WHERE table_type = 'BASE TABLE' AND table_schema <> 'information_schema'
                AND left(table_schema, 3) <> 'pg_' AND right(table_schema, 6) <> '_probe'
                AND left(table_name, 2) <> '__')
        """;

    private const string TimesMissing = $"""
        {DataTables}
        SELECT t.table_schema || '.' || t.table_name || '.' || needed.column_name
        FROM data t
        CROSS JOIN (VALUES ('created_at'), ('updated_at')) AS needed (column_name)
        LEFT JOIN information_schema.columns c
            ON c.table_schema = t.table_schema AND c.table_name = t.table_name AND c.column_name = needed.column_name
        WHERE c.column_name IS NULL OR c.data_type <> 'timestamp with time zone'
            OR c.is_nullable <> 'NO' OR c.column_default IS NOT NULL
        ORDER BY 1
        """;

    private const string TimesWithoutZone = $"""
        {DataTables}
        SELECT c.table_schema || '.' || c.table_name || '.' || c.column_name
        FROM information_schema.columns c
        JOIN data USING (table_schema, table_name)
        WHERE c.data_type = 'timestamp without time zone' OR c.udt_name = '_timestamp'
        ORDER BY 1
        """;

    private const string LooseVersions = $"""
        {DataTables}
        SELECT c.table_schema || '.' || c.table_name || '.' || c.column_name
        FROM information_schema.columns c
        JOIN data USING (table_schema, table_name)
        WHERE c.column_name = 'version'
            AND (c.data_type <> 'integer' OR c.is_nullable <> 'NO' OR c.column_default IS NOT NULL)
        ORDER BY 1
        """;

    // An index serves a foreign key when its first columns are the key's, in any order; a partial one
    // does not.
    private const string KeysWithoutIndex = """
        SELECT c.conrelid::regclass::text || ' ' || c.conname
        FROM pg_constraint c
        JOIN pg_namespace n ON n.oid = c.connamespace
        WHERE c.contype = 'f' AND n.nspname <> 'information_schema' AND left(n.nspname, 3) <> 'pg_'
            AND right(n.nspname, 6) <> '_probe'
            AND NOT EXISTS (
                SELECT 1 FROM pg_index i
                WHERE i.indrelid = c.conrelid AND i.indpred IS NULL
                    AND (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] @> c.conkey
                    AND (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] <@ c.conkey)
        ORDER BY 1
        """;

    [Then(@"every table should have ""created_at"" and ""updated_at"" as required times with a time zone and no default")]
    public Task ThenEveryTableShouldHaveItsTimes() =>
        AssertNoneAsync(TimesMissing, "Missing, or not a required timestamp with time zone and no default");

    [Then(@"no column should hold a time without a time zone")]
    public Task ThenNoColumnShouldHoldATimeWithoutAZone() =>
        AssertNoneAsync(TimesWithoutZone, "A time without a time zone: store timestamp with time zone");

    [Then(@"every ""version"" column should be a required integer with no default")]
    public Task ThenEveryVersionShouldBeARequiredInteger() =>
        AssertNoneAsync(LooseVersions, "Not a required integer with no default");

    [Then(@"every foreign key should have an index that starts with its columns")]
    public Task ThenEveryForeignKeyShouldHaveAnIndex() =>
        AssertNoneAsync(KeysWithoutIndex, "A foreign key with no index that starts with its columns");

    private static async Task AssertNoneAsync(string query, string problem)
    {
        await using var connection = new NpgsqlConnection(ContainerHooks.ConnectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(query, connection);
        await using var reader = await command.ExecuteReaderAsync();
        var found = new List<string>();
        while (await reader.ReadAsync())
        {
            found.Add(reader.GetString(0));
        }

        Assert.True(found.Count == 0, $"{problem}: {string.Join(", ", found)}");
    }
}

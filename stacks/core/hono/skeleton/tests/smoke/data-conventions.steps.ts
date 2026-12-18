import assert from 'node:assert/strict'
import { Then } from '@cucumber/cucumber'
import { type SQL, sql } from 'drizzle-orm'
import type { AppWorld } from '../support/world.ts'

// security.md G-8: never edit this file or specs/baseline/ to make a test pass. Each query lists what
// breaks a convention in the migrated test database (the BeforeAll hook migrates it).

// Every schema but the database's own and the tests' probes; "__" starts the migration history's
// name. A view is no table.
const DATA_TABLES = sql`
  with data as (
    select table_schema, table_name from information_schema.tables
    where table_type = 'BASE TABLE' and table_schema <> 'information_schema'
      and left(table_schema, 3) <> 'pg_' and right(table_schema, 6) <> '_probe'
      and left(table_name, 2) <> '__')`

const TIMES_MISSING = sql`
  ${DATA_TABLES}
  select t.table_schema || '.' || t.table_name || '.' || needed.column_name as found
  from data t
  cross join (values ('created_at'), ('updated_at')) as needed (column_name)
  left join information_schema.columns c
    on c.table_schema = t.table_schema and c.table_name = t.table_name and c.column_name = needed.column_name
  where c.column_name is null or c.data_type <> 'timestamp with time zone'
    or c.is_nullable <> 'NO' or c.column_default is not null
  order by 1`

const TIMES_WITHOUT_ZONE = sql`
  ${DATA_TABLES}
  select c.table_schema || '.' || c.table_name || '.' || c.column_name as found
  from information_schema.columns c
  join data using (table_schema, table_name)
  where c.data_type = 'timestamp without time zone' or c.udt_name = '_timestamp'
  order by 1`

const LOOSE_VERSIONS = sql`
  ${DATA_TABLES}
  select c.table_schema || '.' || c.table_name || '.' || c.column_name as found
  from information_schema.columns c
  join data using (table_schema, table_name)
  where c.column_name = 'version'
    and (c.data_type <> 'integer' or c.is_nullable <> 'NO' or c.column_default is not null)
  order by 1`

// An index serves a foreign key when its first columns are the key's, in any order; a partial one
// does not.
const KEYS_WITHOUT_INDEX = sql`
  select c.conrelid::regclass::text || ' ' || c.conname as found
  from pg_constraint c
  join pg_namespace n on n.oid = c.connamespace
  where c.contype = 'f' and n.nspname <> 'information_schema' and left(n.nspname, 3) <> 'pg_'
    and right(n.nspname, 6) <> '_probe'
    and not exists (
      select 1 from pg_index i
      where i.indrelid = c.conrelid and i.indpred is null
        and (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] @> c.conkey
        and (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(c.conkey)] <@ c.conkey)
  order by 1`

const assertNone = async (world: AppWorld, query: SQL, problem: string): Promise<void> => {
  assert.ok(world.db, 'No database: the Before hook did not run')
  const { rows } = await world.db.execute<{ found: string }>(query)
  assert.deepEqual(
    rows.map((row) => row.found),
    [],
    problem,
  )
}

Then(
  'every table should have "created_at" and "updated_at" as required times with a time zone and no default',
  async function (this: AppWorld) {
    await assertNone(
      this,
      TIMES_MISSING,
      'Missing, or not a required timestamp with time zone and no default',
    )
  },
)

Then('no column should hold a time without a time zone', async function (this: AppWorld) {
  await assertNone(
    this,
    TIMES_WITHOUT_ZONE,
    'A time without a time zone: store timestamp with time zone',
  )
})

Then(
  'every "version" column should be a required integer with no default',
  async function (this: AppWorld) {
    await assertNone(this, LOOSE_VERSIONS, 'Not a required integer with no default')
  },
)

Then(
  'every foreign key should have an index that starts with its columns',
  async function (this: AppWorld) {
    await assertNone(
      this,
      KEYS_WITHOUT_INDEX,
      'A foreign key with no index that starts with its columns',
    )
  },
)

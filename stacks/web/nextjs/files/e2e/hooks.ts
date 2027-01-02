import { Client } from 'pg'
import { BeforeScenario } from './fixtures'

const TEST_DATABASE = {
  host: 'localhost',
  port: 5433,
  user: 'postgres',
  password: 'dev-only-postgres-password',
  database: '{{PROJECT_DB_NAME}}',
}

const EMPTY_TABLES = `
DO $$
DECLARE tables text;
BEGIN
  SELECT string_agg(format('%I.%I', schemaname, tablename), ', ') INTO tables
  FROM pg_tables
  WHERE schemaname = 'public' AND NOT starts_with(tablename, '__');
  IF tables IS NOT NULL THEN
    EXECUTE 'TRUNCATE ' || tables || ' RESTART IDENTITY CASCADE';
  END IF;
END $$`

BeforeScenario(async () => {
  const client = new Client(TEST_DATABASE)
  await client.connect()
  try {
    await client.query(EMPTY_TABLES)
  } finally {
    await client.end()
  }
})

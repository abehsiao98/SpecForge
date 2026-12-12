import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { sql } from 'drizzle-orm'
import type { Database } from '../../src/infrastructure/db/client.ts'

// drizzle.config.ts sits in the package root; run drizzle-kit there wherever cucumber-js started.
const PACKAGE_ROOT = fileURLToPath(new URL('../../', import.meta.url))

// Creates the tables of src/infrastructure/db/schema in a fresh database. `push` compares the
// schema with the database directly (no migration files); --force skips the confirmation prompt.
// An empty schema is fine: drizzle-kit reports "No changes detected".
export const pushSchema = (databaseUrl: string): void => {
  execSync('pnpm exec drizzle-kit push --force', {
    cwd: PACKAGE_ROOT,
    // biome-ignore lint/style/useNamingConvention: environment variable name
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: 'pipe',
  })
}

// Empties every table in the public schema, so each scenario starts from a clean database.
// sql.identifier quotes each table name, so no raw SQL is needed (security.md G-7).
export const truncateAllTables = async (db: Database): Promise<void> => {
  const { rows } = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public'`,
  )
  if (rows.length === 0) return
  const tables = sql.join(
    rows.map(({ tablename }) => sql`public.${sql.identifier(tablename)}`),
    sql`, `,
  )
  await db.execute(sql`truncate ${tables} restart identity cascade`)
}

import { drizzle, type NodePgDatabase, type NodePgQueryResultHKT } from 'drizzle-orm/node-postgres'
import type { PgDatabase } from 'drizzle-orm/pg-core'
import { Pool } from 'pg'
import * as schema from './schema/index.ts'

export type Database = NodePgDatabase<typeof schema>

export type Executor = PgDatabase<NodePgQueryResultHKT, typeof schema>

export const createDatabase = (
  url: string,
  poolMax = 10,
): { readonly db: Database; readonly close: () => Promise<void> } => {
  const pool = new Pool({
    connectionString: url,
    max: poolMax,
    // query_timeout, a little after statement_timeout, covers a network that lost the server.
    connectionTimeoutMillis: 15_000,
    statement_timeout: 30_000,
    query_timeout: 35_000,
  })
  // Without a listener, a dropped idle connection would crash the process.
  pool.on('error', () => undefined)
  // snake_case, as drizzle.config.ts writes the migrations.
  return { db: drizzle({ client: pool, schema, casing: 'snake_case' }), close: () => pool.end() }
}

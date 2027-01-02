import { drizzle, type NodePgDatabase, type NodePgQueryResultHKT } from 'drizzle-orm/node-postgres'
import type { PgDatabase } from 'drizzle-orm/pg-core'
import { Pool } from 'pg'
import type { AppConfig } from '../../config.ts'
import { log } from '../http/trace.ts'
import * as schema from './schema/index.ts'

export type Database = NodePgDatabase<typeof schema>

export type Executor = PgDatabase<NodePgQueryResultHKT, typeof schema>

export const createDatabase = (
  config: AppConfig,
): { readonly db: Database; readonly close: () => Promise<void> } => {
  const pool = new Pool({
    connectionString: config.databaseUrl,
    max: config.databasePoolMax,
    connectionTimeoutMillis: config.databaseConnectTimeoutSeconds * 1000,
    // query_timeout, a little after statement_timeout, covers a network that lost the server.
    statement_timeout: config.databaseQueryTimeoutSeconds * 1000,
    query_timeout: config.databaseQueryTimeoutSeconds * 1000 + 5000,
  })
  // Without a listener, a dropped idle connection would crash the process.
  pool.on('error', (error) => {
    log('warn', { message: 'An idle database connection dropped', error: error.stack })
  })
  // snake_case, as drizzle.config.ts writes the migrations.
  return { db: drizzle({ client: pool, schema, casing: 'snake_case' }), close: () => pool.end() }
}

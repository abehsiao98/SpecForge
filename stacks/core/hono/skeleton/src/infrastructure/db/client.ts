import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema/index.ts'

export type Database = NodePgDatabase<typeof schema>

// The pool opens a connection on its first query, so building an app never needs a database.
export const createDatabase = (
  url: string,
): { readonly db: Database; readonly close: () => Promise<void> } => {
  const pool = new Pool({ connectionString: url })
  // A dropped idle connection (a database restart; the web tests remove their database before the
  // core stops) is replaced on the next query. Without a listener the process would crash.
  pool.on('error', () => undefined)
  return { db: drizzle({ client: pool, schema }), close: () => pool.end() }
}

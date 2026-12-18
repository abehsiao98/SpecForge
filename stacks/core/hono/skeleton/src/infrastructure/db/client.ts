import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema/index.ts'

export type Database = NodePgDatabase<typeof schema>

// The pool opens a connection on its first query, so building an app never needs a database.
export const createDatabase = (
  url: string,
  poolMax = 10,
): { readonly db: Database; readonly close: () => Promise<void> } => {
  const pool = new Pool({
    connectionString: url,
    max: poolMax,
    // A database that stops answering fails the request instead of holding it: the wait for a
    // connection (a free one too, when all are busy) and for each statement is bounded.
    // statement_timeout ends a statement on the server, with an error that has a code (57014);
    // query_timeout, a little later, covers a network that lost the server.
    connectionTimeoutMillis: 15_000,
    statement_timeout: 30_000,
    query_timeout: 35_000,
  })
  // A dropped idle connection (a database restart; the web tests remove their database before the
  // core stops) is replaced on the next query. Without a listener the process would crash.
  pool.on('error', () => undefined)
  return { db: drizzle({ client: pool, schema }), close: () => pool.end() }
}

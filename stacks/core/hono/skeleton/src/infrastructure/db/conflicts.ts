import { DrizzleQueryError } from 'drizzle-orm'
import { getTableConfig, type PgTable } from 'drizzle-orm/pg-core'
import { DatabaseError } from 'pg'

// The PostgreSQL errors the infrastructure answers with 409 (security.md §6).
export const UNIQUE_VIOLATION = '23505'
export const FOREIGN_KEY_VIOLATION = '23503'

const fields = new Map<string, string>()

// Called in a table's schema file, beside the table: a value repeated in one of its unique indexes or
// constraints answers 409 with the request field in `errors`, which the web shows on that field.
//   reportConflictsOn(users, { users_email_unique: 'email' })
// A name the table has no unique index or constraint of stops the app when it loads.
export const reportConflictsOn = (
  table: PgTable,
  uniqueFields: Readonly<Record<string, string>>,
): void => {
  const config = getTableConfig(table)
  const unique = new Set([
    ...config.indexes.filter((index) => index.config.unique).map((index) => index.config.name),
    ...config.uniqueConstraints.map((constraint) => constraint.getName()),
    ...config.columns.filter((column) => column.isUnique).map((column) => column.uniqueName),
  ])
  for (const [name, field] of Object.entries(uniqueFields)) {
    if (!unique.has(name)) {
      throw new Error(`${config.name} has no unique index or constraint named ${name}`)
    }
    fields.set(name, field)
  }
}

export const conflictField = (constraint: string | undefined): string | undefined =>
  constraint === undefined ? undefined : fields.get(constraint)

// The first error of this class in the chain: Drizzle wraps the database's error in `cause`, and so
// may a route that turned a Result back into an exception. Stops at an error it has seen: a chain can
// loop, and this runs inside onError.
export const causeOf = <T extends Error>(
  error: unknown,
  type: new (...args: never[]) => T,
): T | undefined => {
  const seen = new Set<Error>()
  let current = error
  while (current instanceof Error && !seen.has(current)) {
    if (current instanceof type) return current
    seen.add(current)
    current = current.cause
  }
  return undefined
}

// What the log keeps of a failed query: never a value from the data (security.md §6). Not the
// database error's message or detail, which can quote a value, nor Drizzle's message, which lists the
// query's parameters: the query itself (placeholders only), the database's code and where it failed,
// or else the error Drizzle wraps (a pool or network failure).
export const queryLogFields = (error: unknown): Readonly<Record<string, unknown>> | undefined => {
  const wrapper = causeOf(error, DrizzleQueryError)
  const database = causeOf(error, DatabaseError)
  if (database !== undefined) {
    const { code, constraint, table, column } = database
    return { query: wrapper?.query, code, constraint, table, column }
  }
  if (wrapper === undefined) return undefined
  return { query: wrapper.query, error: wrapper.cause?.stack ?? String(wrapper.cause) }
}

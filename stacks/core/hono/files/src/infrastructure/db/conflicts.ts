import { DrizzleQueryError } from 'drizzle-orm'
import { getTableConfig, type PgTable } from 'drizzle-orm/pg-core'
import { DatabaseError } from 'pg'

export const UNIQUE_VIOLATION = '23505'
export const FOREIGN_KEY_VIOLATION = '23503'

const fields = new Map<string, string>()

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

// Stops at an error it has seen: a cause chain can loop, and this runs inside onError.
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

// No value from the data: not the database's message or detail, nor Drizzle's, which lists the parameters.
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

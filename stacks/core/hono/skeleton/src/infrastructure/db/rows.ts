import { and, eq, getTableColumns, sql } from 'drizzle-orm'
import { integer, type PgColumn, type PgTable, timestamp } from 'drizzle-orm/pg-core'
import { type Clock, systemClock } from '../time/clock.ts'
import type { Executor } from './client.ts'

let rowClock: Clock = systemClock

export const setRowClock = (clock: Clock): void => {
  rowClock = clock
}

// One reading per statement: a new row's two times must be the same instant.
let reading: Date | undefined

const rowTime = (): Date => {
  if (reading === undefined) {
    reading = rowClock.now()
    queueMicrotask(() => {
      reading = undefined
    })
  }
  return reading
}

export const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().$defaultFn(rowTime),
  updatedAt: timestamp({ withTimezone: true }).notNull().$defaultFn(rowTime).$onUpdateFn(rowTime),
}

export const versioned = {
  version: integer()
    .notNull()
    .$defaultFn(() => 1)
    // A function, not an arrow, for `this`: a bare `version` is ambiguous in an upsert.
    .$onUpdateFn(function (this: PgColumn) {
      return sql`${this} + 1`
    }),
}

// `told` is what the user reads; without it, the infrastructure's own text.
export class VersionConflict extends Error {
  readonly told: string | undefined
  constructor(version: number, told: string | undefined) {
    super(`The row moved past version ${version}`)
    this.told = told
  }
}

type Versioned = PgTable & { readonly version: PgColumn }

export const keyOf = (table: PgTable): [string, PgColumn] => {
  const keys = Object.entries(getTableColumns(table)).filter(([, column]) => column.primary)
  const [key] = keys
  if (key === undefined || keys.length > 1) {
    throw new Error(
      'updateVersioned and readPage need a table whose key is one column marked .primaryKey()',
    )
  }
  return key
}

export const updateVersioned = async <T extends Versioned>(
  db: Executor,
  table: T,
  id: string,
  version: number,
  values: Partial<T['$inferInsert']>,
  told?: string,
): Promise<T['$inferSelect'] | undefined> => {
  const rows: Versioned = table
  const [name, key] = keyOf(rows)
  const [row] = await db
    .update(rows)
    .set({
      ...values,
      [name]: undefined,
      createdAt: undefined,
      updatedAt: undefined,
      version: sql`${rows.version} + 1`,
    })
    .where(and(eq(key, id), eq(rows.version, version)))
    .returning()
  if (row !== undefined) return row
  const [found] = await db.select({ key }).from(rows).where(eq(key, id))
  if (found === undefined) return undefined
  throw new VersionConflict(version, told)
}

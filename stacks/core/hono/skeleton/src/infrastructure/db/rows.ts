import { and, eq, getTableColumns, sql } from 'drizzle-orm'
import {
  integer,
  type PgColumn,
  type PgTable,
  type PgUpdateSetSource,
  timestamp,
} from 'drizzle-orm/pg-core'
import { type Clock, systemClock } from '../time/clock.ts'
import type { Executor } from './client.ts'

// The clock the row times come from: the app's (createApp sets it), which the tests set.
let rowClock: Clock = systemClock

export const setRowClock = (clock: Clock): void => {
  rowClock = clock
}

// One reading per statement: Drizzle asks each column for its value in turn, and a new row's two
// times must be the same instant.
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

// Every table's times (techstack.md 設計慣例), spread into each table: `...timestamps`. Drizzle fills
// them on every insert and update, an update of many rows included, so no slice writes them. The
// database gives them no default: a row written past Drizzle fails instead of taking its time.
export const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().$defaultFn(rowTime),
  updatedAt: timestamp({ withTimezone: true }).notNull().$defaultFn(rowTime).$onUpdateFn(rowTime),
}

// A table a PUT changes (techstack.md 設計慣例): `...versioned`. 1 when the row is added and one more
// with every update; updateVersioned checks it.
export const versioned = {
  version: integer()
    .notNull()
    .$defaultFn(() => 1)
    // Drizzle calls it on the table's own column (`this`), which it writes with the table's name: a bare
    // `version` is ambiguous in an upsert, beside the row it would have inserted.
    .$onUpdateFn(function (this: PgColumn) {
      return sql`${this} + 1`
    }),
}

// A PUT that brought a version the row has moved past: onError answers 409.
export class VersionConflict extends Error {}

type Versioned = PgTable & { readonly version: PgColumn }

// The row's key, whatever the data model names it (`product_id`), and its name in the table.
const keyOf = (table: PgTable): [string, PgColumn] => {
  const keys = Object.entries(getTableColumns(table)).filter(([, column]) => column.primary)
  const [key] = keys
  if (key === undefined || keys.length > 1) {
    throw new Error('updateVersioned needs a table whose key is one column marked .primaryKey()')
  }
  return key
}

// A PUT's update: saves the row only if it is still at the version the client read, so a later save
// does not overwrite an earlier one. undefined when there is no such row (the slice answers 404).
export const updateVersioned = async <T extends Versioned>(
  db: Executor,
  table: T,
  id: string,
  version: number,
  values: PgUpdateSetSource<T>,
): Promise<T['$inferSelect'] | undefined> => {
  // Drizzle's types cannot follow a table given as a type parameter: the queries see any table with
  // a version, and the row is this table's.
  const rows: Versioned = table
  const [name, key] = keyOf(rows)
  const [row] = await db
    .update(rows)
    // After the values, which a PUT body fills with the whole row: its key and times are not the
    // client's to change (an undefined column is not written, and the clock fills updatedAt), and its
    // version must not stop the row's moving on.
    .set({
      ...values,
      [name]: undefined,
      createdAt: undefined,
      updatedAt: undefined,
      version: sql`${rows.version} + 1`,
    })
    .where(and(eq(key, id), eq(rows.version, version)))
    .returning()
  if (row !== undefined) return row as T['$inferSelect']
  const [found] = await db.select({ key }).from(rows).where(eq(key, id))
  if (found === undefined) return undefined
  throw new VersionConflict(`The row moved past version ${version}`)
}

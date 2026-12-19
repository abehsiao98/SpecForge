import { count, type SQL } from 'drizzle-orm'
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core'
import type { Executor } from './client.ts'
import { keyOf } from './rows.ts'

// The contract's paging: validate('query', …) has already checked and defaulted limit and offset.
type Paging = { readonly limit: number; readonly offset: number }

type Rows = {
  readonly where?: SQL | undefined
  readonly orderBy: readonly (SQL | PgColumn)[]
}

// One page of a table's rows and how many match in all. The key is the last sort column:
// rows with equal values keep their place from page to page.
export const readPage = async <T extends PgTable>(
  db: Executor,
  table: T,
  { limit, offset }: Paging,
  { where, orderBy }: Rows,
): Promise<{ items: T['$inferSelect'][]; total: number }> => {
  const rows: PgTable = table
  const [, key] = keyOf(rows)
  const [items, totals] = await Promise.all([
    db
      .select()
      .from(rows)
      .where(where)
      .orderBy(...orderBy, key)
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(rows).where(where),
  ])
  return { items: items as T['$inferSelect'][], total: totals[0]?.total ?? 0 }
}

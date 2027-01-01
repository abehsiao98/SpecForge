import type { ProbeDetails, ProbeLine } from '@{{PROJECT_NAME}}/contracts'
import {
  bigint,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'
import { timestamps, versioned } from '../rows.ts'

export const probeItems = pgTable(
  'probe_items',
  {
    id: uuid().primaryKey(),
    name: text().notNull(),
    note: text(),
    status: text({ enum: ['active', 'archived'] }).notNull(),
    quantity: integer().notNull(),
    points: bigint({ mode: 'number' }).notNull(),
    ratio: doublePrecision().notNull(),
    dueDate: date().notNull(),
    remindAt: timestamp({ withTimezone: true }),
    nextStatus: text({ enum: ['active', 'archived'] }),
    details: jsonb().$type<ProbeDetails>(),
    lines: jsonb().$type<ProbeLine[]>().notNull(),
    // Not in the contract: a response that sent the row as it is would leak it.
    internalNote: text().notNull(),
    ...timestamps,
    ...versioned,
  },
  (t) => [index().on(t.status), index().on(t.updatedAt)],
)

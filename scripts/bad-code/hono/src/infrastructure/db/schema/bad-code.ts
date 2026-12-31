import { pgTable, timestamp, uuid } from 'drizzle-orm/pg-core'

export const badCode = pgTable('bad_code', {
  id: uuid().primaryKey(),
  paidAt: timestamp(), // ✗ no-restricted-syntax
})

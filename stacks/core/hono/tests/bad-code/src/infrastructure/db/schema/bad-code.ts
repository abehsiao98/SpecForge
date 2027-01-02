import { pgTable, timestamp, uuid } from 'drizzle-orm/pg-core'

export const badCode = pgTable('bad_code', {
  id: uuid().primaryKey(),
  token: uuid().defaultRandom(), // ✗ no-restricted-syntax
  paidAt: timestamp(), // ✗ no-restricted-syntax
  createdAt: timestamp({ withTimezone: true }), // ✗ no-restricted-syntax
  dueAt: timestamp({ withTimezone: true }).$defaultFn(() => new Date()), // ✗ no-restricted-syntax
  sentAt: timestamp({ withTimezone: true }).$defaultFn(() => new Date(Date.now())), // ✗ no-restricted-properties
})

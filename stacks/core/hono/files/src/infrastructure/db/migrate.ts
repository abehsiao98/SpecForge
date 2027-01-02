import { fileURLToPath } from 'node:url'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import type { Database } from './client.ts'

const MIGRATIONS = fileURLToPath(new URL('../../../drizzle', import.meta.url))

export const applyMigrations = (db: Database): Promise<void> =>
  migrate(db, { migrationsFolder: MIGRATIONS })

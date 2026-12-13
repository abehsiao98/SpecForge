import { fileURLToPath } from 'node:url'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import type { Database } from './client.ts'

// `just migration <name>` writes here (drizzle.config.ts).
const MIGRATIONS = fileURLToPath(new URL('../../../drizzle', import.meta.url))

// Applies the migrations not applied yet. Drizzle records them in its own schema, not in public.
export const applyMigrations = (db: Database): Promise<void> =>
  migrate(db, { migrationsFolder: MIGRATIONS })

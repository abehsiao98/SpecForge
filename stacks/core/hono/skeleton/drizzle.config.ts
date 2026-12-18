import { defineConfig } from 'drizzle-kit'

// Read by drizzle-kit: `just migration <name>` writes a migration to ./drizzle from the schema.
// snake_case, as db/client.ts reads the tables: a column is named by its key (createdAt → created_at).
export default defineConfig({
  dialect: 'postgresql',
  casing: 'snake_case',
  schema: './src/infrastructure/db/schema/index.ts',
  out: './drizzle',
  dbCredentials: { url: process.env['DATABASE_URL'] ?? '' },
})

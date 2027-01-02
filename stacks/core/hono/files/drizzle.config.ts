import { defineConfig } from 'drizzle-kit'

// snake_case, as db/client.ts reads the tables.
export default defineConfig({
  dialect: 'postgresql',
  casing: 'snake_case',
  schema: './src/infrastructure/db/schema/index.ts',
  out: './drizzle',
  dbCredentials: { url: process.env['DATABASE_URL'] ?? '' },
})

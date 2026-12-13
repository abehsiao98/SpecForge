import { defineConfig } from 'drizzle-kit'

// Read by drizzle-kit: `just migration <name>` writes a migration to ./drizzle from the schema.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/infrastructure/db/schema/index.ts',
  out: './drizzle',
  dbCredentials: { url: process.env['DATABASE_URL'] ?? '' },
})

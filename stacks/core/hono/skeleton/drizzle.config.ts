import { defineConfig } from 'drizzle-kit'

// Read by drizzle-kit (the BDD hooks run `drizzle-kit push` against the test container).
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/infrastructure/db/schema/index.ts',
  out: './drizzle',
  dbCredentials: { url: process.env['DATABASE_URL'] ?? '' },
})

import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { AfterAll, Before, BeforeAll } from '@cucumber/cucumber'
import { createApp } from '../../src/app.ts'
import { type AppConfig, loadConfig } from '../../src/config.ts'
import { createDatabase } from '../../src/infrastructure/db/client.ts'
import { applyMigrations } from '../../src/infrastructure/db/migrate.ts'
import { createClock } from '../../src/infrastructure/time/clock.ts'
import { schemaIsMigrated, truncateAllTables } from './database.ts'
import type { AppWorld } from './world.ts'

// Not the business's time zone: code that takes the date in the server's time zone fails here too.
process.env['TZ'] = 'UTC'

// Its own line, so how Biome wraps the URL below does not depend on the project name's length.
const DATABASE_NAME = '{{PROJECT_DB_NAME}}'
const DATABASE_URL = `postgres://postgres:dev-only-postgres-password@localhost:5433/${DATABASE_NAME}`

let config: AppConfig | undefined
let database: ReturnType<typeof createDatabase> | undefined

BeforeAll({ timeout: 120_000 }, async () => {
  assert.ok(
    schemaIsMigrated(),
    'The schema changed without a migration: run just migration <name>.',
  )
  // The project's own test database, new and empty for every run.
  execSync('just db-test')
  config = loadConfig({ NODE_ENV: 'test', DATABASE_URL })
  database = createDatabase(config)
  await applyMigrations(database.db)
})

Before(async function (this: AppWorld) {
  assert.ok(config, 'No config: BeforeAll did not finish')
  assert.ok(database, 'No database: BeforeAll did not finish')
  await truncateAllTables(database.db)
  this.db = database.db
  this.clock = createClock(() => new Date(this.now.epochMilliseconds))
  this.app = await createApp({ config, db: database.db, clock: this.clock })
})

AfterAll(async () => {
  await database?.close()
  execSync('just db-test-stop')
})

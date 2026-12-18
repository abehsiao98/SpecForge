import assert from 'node:assert/strict'
import { AfterAll, Before, BeforeAll } from '@cucumber/cucumber'
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql'
import { createApp } from '../../src/app.ts'
import { loadConfig } from '../../src/config.ts'
import { createDatabase } from '../../src/infrastructure/db/client.ts'
import { applyMigrations } from '../../src/infrastructure/db/migrate.ts'
import { createClock } from '../../src/infrastructure/time/clock.ts'
import { postgresImage, schemaIsMigrated, truncateAllTables } from './database.ts'
import type { AppWorld } from './world.ts'

// Not the business's time zone: code that takes the date or time in the server's time zone fails here,
// not only on a server elsewhere (techstack.md 業務時區).
process.env['TZ'] = 'UTC'

let container: StartedPostgreSqlContainer | undefined
let database: ReturnType<typeof createDatabase> | undefined

// Pulling the image on a first run can take a while.
BeforeAll({ timeout: 120_000 }, async () => {
  assert.ok(
    schemaIsMigrated(),
    'The schema changed without a migration: run just migration <name>.',
  )
  container = await new PostgreSqlContainer(postgresImage()).start()
  database = createDatabase(container.getConnectionUri())
  await applyMigrations(database.db)
})

Before(async function (this: AppWorld) {
  assert.ok(container, 'No container: BeforeAll did not finish')
  assert.ok(database, 'No database: BeforeAll did not finish')
  await truncateAllTables(database.db)
  this.db = database.db
  this.clock = createClock(() => new Date(this.now.epochMilliseconds))
  this.app = await createApp({
    config: loadConfig({ NODE_ENV: 'test', DATABASE_URL: container.getConnectionUri() }),
    db: database.db,
    clock: this.clock,
  })
})

// Close the pool before stopping the container, so no connection dies mid-query.
AfterAll(async () => {
  await database?.close()
  await container?.stop()
})

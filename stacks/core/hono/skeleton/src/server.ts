import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { createDatabase } from './infrastructure/db/client.ts'
import { applyMigrations } from './infrastructure/db/migrate.ts'

const config = loadConfig(process.env)
const { db, close } = createDatabase(config.databaseUrl)
// So `just dev` runs the current schema.
if (config.nodeEnv === 'development') await applyMigrations(db)
const app = await createApp({ config, db })

const server = serve({ fetch: app.fetch, hostname: config.host, port: config.port }, (info) => {
  console.log(`core listening on http://localhost:${info.port}`)
})

// Once only: a second signal (Ctrl+C, then SIGTERM) must not close the server and pool again.
let closing = false
const shutdown = (): void => {
  if (closing) return
  closing = true
  server.close((serverError) => {
    if (serverError) console.error(serverError)
    close().then(
      () => process.exit(serverError ? 1 : 0),
      (poolError: unknown) => {
        console.error(poolError)
        process.exit(1)
      },
    )
  })
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)

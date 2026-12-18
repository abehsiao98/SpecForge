import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { createDatabase } from './infrastructure/db/client.ts'
import { applyMigrations } from './infrastructure/db/migrate.ts'
import { log } from './infrastructure/http/trace.ts'
import { systemClock } from './infrastructure/time/clock.ts'

const config = loadConfig(process.env)
const { db, close } = createDatabase(config.databaseUrl, config.databasePoolMax)
// So `just dev` runs the current schema.
if (config.nodeEnv === 'development') await applyMigrations(db)
const app = await createApp({ config, db, clock: systemClock })

const server = serve({ fetch: app.fetch, hostname: config.host, port: config.port }, (info) => {
  log('info', { message: `core listening on http://localhost:${info.port}` })
})

// Stops taking new connections, then waits for the requests in flight.
const closeServer = (): Promise<Error | undefined> =>
  new Promise((resolve) => {
    server.close(resolve)
  })

// Once only: a second signal (Ctrl+C, then SIGTERM) must not close the server and pool again.
let closing = false
const shutdown = async (): Promise<void> => {
  if (closing) return
  closing = true
  const serverError = await closeServer()
  if (serverError) {
    log('error', { message: 'Closing the server failed', error: serverError.stack })
  }
  try {
    await close()
  } catch (poolError) {
    const error = poolError instanceof Error ? poolError.stack : String(poolError)
    log('error', { message: 'Closing the database pool failed', error })
    process.exit(1)
  }
  process.exit(serverError ? 1 : 0)
}
// Not awaited: a signal handler cannot wait, and shutdown ends the process itself.
process.once('SIGINT', () => void shutdown())
process.once('SIGTERM', () => void shutdown())

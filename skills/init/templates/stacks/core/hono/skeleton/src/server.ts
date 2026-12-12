import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { createDatabase } from './infrastructure/db/client.ts'

const config = loadConfig(process.env)
const { db, close } = createDatabase(config.databaseUrl)
const app = await createApp({ config, db })

const server = serve({ fetch: app.fetch, hostname: config.host, port: config.port }, (info) => {
  console.log(`core listening on http://localhost:${info.port}`)
})

// Graceful shutdown: `docker stop` and process managers send SIGTERM, Ctrl+C sends SIGINT. Stop
// accepting connections, let in-flight requests finish, then close the database pool. Once only:
// a second signal (Ctrl+C, then SIGTERM) must not close the server and the pool again.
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

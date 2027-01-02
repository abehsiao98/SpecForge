import { createServer } from 'node:http'
import { serve } from '@hono/node-server'
import { createApp } from '../src/app.ts'
import { loadConfig } from '../src/config.ts'
import { createDatabase } from '../src/infrastructure/db/client.ts'
import { applyMigrations } from '../src/infrastructure/db/migrate.ts'
import { createClock } from '../src/infrastructure/time/clock.ts'

// The core as packages/acceptance tests it, from outside: the app itself on a database of its own,
// with a clock the tests set. src/server.ts has no such switch.
const required = (name: string): string => {
  const value = process.env[name]
  if (value === undefined) throw new Error(`${name} is not set: run just accept core`)
  return value
}

const config = loadConfig({
  NODE_ENV: 'test',
  PORT: required('ACCEPTANCE_PORT'),
  DATABASE_URL: required('ACCEPTANCE_DATABASE'),
  CORS_ORIGIN: required('ACCEPTANCE_WEB_ORIGIN'),
  // The tests send far more in a second than a person does.
  RATE_LIMIT_PER_SECOND: '1000000',
})
const { db } = createDatabase(config)
await applyMigrations(db)

const time = { now: new Date(0) }
createServer((request, response) => {
  const now = new URL(request.url ?? '/', 'http://localhost').searchParams.get('now')
  if (now !== null) time.now = new Date(now)
  response.writeHead(now === null ? 400 : 204).end()
}).listen(Number(required('ACCEPTANCE_CLOCK_PORT')), '127.0.0.1')

const app = await createApp({ config, db, clock: createClock(() => time.now) })
serve({ fetch: app.fetch, hostname: config.host, port: config.port })

import { serve } from '@hono/node-server'
import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { createDatabase } from './infrastructure/db/client.ts'

const config = loadConfig(process.env)
const { db } = createDatabase(config.databaseUrl)
const app = await createApp({ config, db })

serve({ fetch: app.fetch, hostname: config.host, port: config.port }, (info) => {
  console.log(`core listening on http://localhost:${info.port}`)
})

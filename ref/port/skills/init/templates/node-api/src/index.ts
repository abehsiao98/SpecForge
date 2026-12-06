import { serve } from '@hono/node-server'
import { app, logger } from './app.js'
import { config } from './shared/config.js'

serve({ fetch: app.fetch, port: config.port }, (info) => {
  logger.info(`Server running on http://localhost:${info.port}`)
})

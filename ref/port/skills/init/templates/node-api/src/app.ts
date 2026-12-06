import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { secureHeaders } from 'hono/secure-headers'
import { bodyLimit } from 'hono/body-limit'
import pino from 'pino'
import { toProblemDetails } from '@{{PROJECT_NAME}}/core/problem-details'
import { corsMiddleware } from './shared/middleware/cors.js'
import { config } from './shared/config.js'

export const logger = pino()

export const app = new Hono()

app.use('*', secureHeaders({
  xFrameOptions: 'DENY',
  referrerPolicy: 'strict-origin-when-cross-origin',
}))
app.use('*', corsMiddleware)
app.use('*', bodyLimit({ maxSize: config.bodyLimit.maxSize }))

app.get('/health', (c) => c.json({ status: 'ok' }))

// Routes are mounted here per slice by /implement (/bdd green):
// Auth router must apply rateLimiter({ windowMs: config.rateLimit.auth.windowMs, limit: config.rateLimit.auth.limit })
// app.route('/api/v1/auth', authRouter)

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return c.json(toProblemDetails(err.status, err.message), err.status)
  }
  logger.error(err)
  return c.json(toProblemDetails(500), 500)
})

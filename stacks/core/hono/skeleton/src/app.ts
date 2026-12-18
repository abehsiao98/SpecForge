import { fileURLToPath } from 'node:url'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { timeout } from 'hono/timeout'
import { DatabaseError } from 'pg'
import {
  causeOf,
  conflictField,
  FOREIGN_KEY_VIOLATION,
  queryLogFields,
  UNIQUE_VIOLATION,
} from './infrastructure/db/conflicts.ts'
import { setRowClock, VersionConflict } from './infrastructure/db/rows.ts'
import { registerHealthRoutes } from './infrastructure/http/health.ts'
import {
  conflictResponse,
  problemResponse,
  versionConflictResponse,
} from './infrastructure/http/problem.ts'
import { globalRateLimit } from './infrastructure/http/rate-limit.ts'
import { requestLog } from './infrastructure/http/request-log.ts'
import { securityHeaders } from './infrastructure/http/security-headers.ts'
import { log, traceIdOf } from './infrastructure/http/trace.ts'
import { registerFeatureRoutes } from './infrastructure/routing/register-routes.ts'
import type { AppDeps } from './infrastructure/routing/types.ts'

// A route still running then answers 504; the database's own timeouts (db/client.ts) end its query.
const REQUEST_TIMEOUT_MS = 30_000

// The Tier 1 pipeline (security.md §0).
export const createApp = async (deps: AppDeps): Promise<Hono> => {
  const { config, db, clock } = deps
  setRowClock(clock)
  const app = new Hono()

  app.onError((error, c) => {
    // Drop the route's headers but CORS (the browser must still read the error): a Set-Cookie or ETag
    // set before the failure does not belong on it.
    for (const name of [...c.res.headers.keys()]) {
      if (!name.startsWith('access-control-')) c.res.headers.delete(name)
    }
    if (error instanceof HTTPException) return problemResponse(c, error.status)
    const database = causeOf(error, DatabaseError)
    if (database?.code === UNIQUE_VIOLATION || database?.code === FOREIGN_KEY_VIOLATION) {
      log('info', { traceId: traceIdOf(c), message: 'Data conflict', ...queryLogFields(error) })
      const unique = database.code === UNIQUE_VIOLATION
      return conflictResponse(c, unique ? conflictField(database.constraint) : undefined)
    }
    if (causeOf(error, VersionConflict) !== undefined) {
      log('info', { traceId: traceIdOf(c), message: 'Version conflict' })
      return versionConflictResponse(c)
    }
    // Unexpected: log it, answer a generic 500 with no detail and no stack (security.md §6).
    log('error', {
      traceId: traceIdOf(c),
      message: 'Unhandled error',
      ...(queryLogFields(error) ?? { error: error.stack ?? String(error) }),
    })
    c.header('Cache-Control', 'no-cache,no-store')
    c.header('Pragma', 'no-cache')
    c.header('Expires', '-1')
    return problemResponse(c, 500)
  })
  app.notFound((c) => problemResponse(c, 404))

  app.use(requestLog())
  app.use(securityHeaders({ isProduction: config.nodeEnv === 'production' }))
  app.use(
    cors({
      origin: [config.corsOrigin],
      allowHeaders: ['Content-Type'],
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
      maxAge: 86_400,
    }),
  )
  app.use(globalRateLimit({ limit: config.rateLimitPerSecond, windowMs: 1000 }))
  app.use(
    bodyLimit({
      maxSize: config.bodyLimitBytes,
      onError: (c) => {
        // Close instead of draining the oversized upload.
        c.header('Connection', 'close')
        return problemResponse(c, 413)
      },
    }),
  )
  app.use(timeout(REQUEST_TIMEOUT_MS))

  registerHealthRoutes(app, db)
  await registerFeatureRoutes(app, deps, fileURLToPath(new URL('./features/', import.meta.url)))
  return app
}

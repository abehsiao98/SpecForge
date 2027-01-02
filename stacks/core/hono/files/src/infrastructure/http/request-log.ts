import type { Context, MiddlewareHandler } from 'hono'
import { matchedRoutes } from 'hono/route'
import { HEALTH_PATHS } from './health.ts'
import { log, startTrace, traceIdOf } from './trace.ts'

// The route's template, not the path, so no id lands in the log.
const routeOf = (c: Context): string | null =>
  matchedRoutes(c).findLast((route) => route.method !== 'ALL')?.path ?? null

export const requestLog = (): MiddlewareHandler => async (c, next) => {
  const start = performance.now()
  startTrace(c)
  await next()
  c.res.headers.set('X-Request-Id', traceIdOf(c))
  if (HEALTH_PATHS.has(c.req.path)) return
  log('info', {
    traceId: traceIdOf(c),
    method: c.req.method,
    route: routeOf(c),
    status: c.res.status,
    durationMs: Math.round(performance.now() - start),
  })
}

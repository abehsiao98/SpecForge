import type { MiddlewareHandler } from 'hono'
import { HEALTH_PATHS } from './health.ts'
import { problemResponse } from './problem.ts'

// One window for the whole instance, not per IP: behind a proxy every client shares the proxy's IP.
export const globalRateLimit = (opts: {
  readonly limit: number
  readonly windowMs: number
}): MiddlewareHandler => {
  let windowStart = Number.NEGATIVE_INFINITY
  let count = 0
  return async (c, next) => {
    // A probe sends no body: one that does could hold memory without limit.
    if (!HEALTH_PATHS.has(c.req.path) || c.req.raw.body !== null) {
      // Monotonic, unlike Date.now(): a wall-clock step back (NTP, VM resume) cannot freeze a window.
      const now = performance.now()
      if (now - windowStart >= opts.windowMs) {
        windowStart = now
        count = 0
      }
      count += 1
      if (count > opts.limit) {
        const seconds = Math.ceil((windowStart + opts.windowMs - now) / 1000)
        c.header('Retry-After', String(Math.max(1, seconds)))
        return problemResponse(c, 429)
      }
    }
    // Not `return next()`: Hono would take the resolved Context for a route's missing response.
    await next()
    return undefined
  }
}

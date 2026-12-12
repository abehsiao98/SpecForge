import type { MiddlewareHandler } from 'hono'
import { problemResponse } from './problem.ts'

// Tier 1 (security.md §0): one coarse in-process limit for the whole instance, a fixed window like
// the .NET core's FixedWindowRateLimiter. Global, not per IP: behind a proxy every client shares the
// proxy's IP, and a per-IP limit would then throttle everyone at once. /health is never counted.
// For real per-IP limiting, first make the real client IP visible: trust X-Forwarded-For only when
// the socket peer (getConnInfo(c).remote.address, from '@hono/node-server/conninfo') is one of your
// known proxies (else the header is spoofable), walk it from the right past your proxies' addresses
// to the client's, then keep one window per IP. Limits shared by several instances need a shared
// store (Tier 2).
export const globalRateLimit = (opts: {
  readonly limit: number
  readonly windowMs: number
}): MiddlewareHandler => {
  let windowStart = Number.NEGATIVE_INFINITY
  let count = 0
  return async (c, next) => {
    if (c.req.path !== '/health') {
      // Monotonic, unlike Date.now(): a wall-clock step back (NTP, VM resume) cannot freeze a window.
      const now = performance.now()
      // A window opens with the first counted request after the previous window expired.
      if (now - windowStart >= opts.windowMs) {
        windowStart = now
        count = 0
      }
      count += 1
      if (count > opts.limit) {
        const seconds = Math.ceil((windowStart + opts.windowMs - now) / 1000)
        c.header('Retry-After', String(Math.max(1, seconds)))
        return problemResponse(c, 429, { detail: 'Rate limit exceeded. Retry later.' })
      }
    }
    // Not `return next()`: next() resolves to the Context, which Hono would take for the response
    // when a route returns none, hiding its "Context is not finalized" error.
    await next()
    return undefined
  }
}

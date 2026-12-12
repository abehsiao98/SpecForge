import type { MiddlewareHandler } from 'hono'
import { type RateLimitInfo, rateLimiter } from 'hono-rate-limiter'
import { problemResponse } from './problem.ts'

// Tier 1 (security.md §0): one coarse in-process limit for the whole instance. Keyed globally, not
// per IP: behind a proxy every client shares the proxy's IP, and a per-IP limit would then throttle
// everyone at once. Per-client limits across instances need a shared store (Tier 2).
// For real per-IP limiting, first make the real client IP visible: trust X-Forwarded-For only when
// the socket peer (getConnInfo(c).remote.address, from '@hono/node-server/conninfo') is one of your
// known proxies (else the header is spoofable), walk it from the right past your proxies' addresses
// to the client's, then return that IP from keyGenerator.
export const globalRateLimit = (opts: {
  readonly limit: number
  readonly windowMs: number
}): MiddlewareHandler =>
  // biome-ignore lint/style/useNamingConvention: `Variables` is the key Hono's Env type requires
  rateLimiter<{ Variables: { rateLimit: RateLimitInfo } }>({
    windowMs: opts.windowMs,
    limit: opts.limit,
    keyGenerator: () => 'global',
    skip: (c) => c.req.path === '/health',
    standardHeaders: false,
    handler: (c) => {
      const { resetTime } = c.get('rateLimit')
      const seconds =
        resetTime === undefined ? 1 : Math.ceil((resetTime.getTime() - Date.now()) / 1000)
      c.header('Retry-After', String(Math.max(1, seconds)))
      return problemResponse(c, 429, { detail: 'Rate limit exceeded. Retry later.' })
    },
  })

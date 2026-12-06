import type { MiddlewareHandler } from 'hono'
import { toProblemDetails } from '@{{PROJECT_NAME}}/core/problem-details'

interface RateLimitConfig {
  readonly windowMs: number
  readonly limit: number
}

/**
 * Fixed-window rate limiter keyed by client IP.
 * Swap for Redis-backed store in distributed deployments.
 */
export const rateLimiter = ({ windowMs, limit }: RateLimitConfig): MiddlewareHandler => {
  const windows = new Map<string, { count: number; expiresAt: number }>()

  setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of windows) {
      if (now > entry.expiresAt) windows.delete(key)
    }
  }, windowMs).unref()

  return async (c, next) => {
    const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
    const now = Date.now()
    const entry = windows.get(ip)

    if (!entry || now > entry.expiresAt) {
      windows.set(ip, { count: 1, expiresAt: now + windowMs })
      c.header('X-RateLimit-Limit', String(limit))
      c.header('X-RateLimit-Remaining', String(limit - 1))
      await next()
      return
    }

    entry.count++
    const remaining = Math.max(0, limit - entry.count)
    c.header('X-RateLimit-Limit', String(limit))
    c.header('X-RateLimit-Remaining', String(remaining))
    c.header('X-RateLimit-Reset', String(Math.ceil(entry.expiresAt / 1000)))

    if (entry.count > limit) {
      c.header('Retry-After', String(Math.ceil((entry.expiresAt - now) / 1000)))
      return c.json(toProblemDetails(429, 'Too many requests. Please try again later.'), 429)
    }

    await next()
  }
}

import { fileURLToPath } from 'node:url'
import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { problemResponse } from './infrastructure/http/problem.ts'
import { globalRateLimit } from './infrastructure/http/rate-limit.ts'
import { securityHeaders } from './infrastructure/http/security-headers.ts'
import { registerFeatureRoutes } from './infrastructure/routing/register-routes.ts'
import type { AppDeps } from './infrastructure/routing/types.ts'

// The Tier 1 pipeline (security.md §0): same order and same answers as the .NET core.
export const createApp = async (deps: AppDeps): Promise<Hono> => {
  const { config } = deps
  const app = new Hono()

  app.onError((error, c) => {
    if (error instanceof HTTPException) return problemResponse(c, error.status)
    // Unexpected: log it, answer a generic 500 with no detail and no stack (security.md §6).
    console.error(error)
    // As ASP.NET Core's exception handler does: drop what the route set before it threw (cookies,
    // caching, validators), keep CORS so the browser can read the 500, and forbid caching it.
    for (const name of [...c.res.headers.keys()]) {
      if (!name.startsWith('access-control-')) c.res.headers.delete(name)
    }
    c.header('Cache-Control', 'no-cache,no-store')
    c.header('Pragma', 'no-cache')
    c.header('Expires', '-1')
    return problemResponse(c, 500)
  })
  app.notFound((c) => problemResponse(c, 404))

  app.use(securityHeaders({ isProduction: config.nodeEnv === 'production' }))
  app.use(
    cors({
      origin: [config.corsOrigin],
      allowHeaders: ['Content-Type'],
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
      maxAge: 86_400,
    }),
  )
  app.use(globalRateLimit({ limit: config.rateLimitPerMinute, windowMs: 60_000 }))
  app.use(
    bodyLimit({
      maxSize: config.bodyLimitBytes,
      onError: (c) => {
        // Refused before the body was read: close the connection instead of draining an oversized
        // upload, as the .NET core does, so no client reuses a connection that still carries it.
        c.header('Connection', 'close')
        return problemResponse(c, 413)
      },
    }),
  )

  app.get('/health', (c) => c.json({ status: 'ok' }))
  await registerFeatureRoutes(app, deps, fileURLToPath(new URL('./features/', import.meta.url)))
  return app
}

const isDev = process.env['NODE_ENV'] !== 'production'

const requireInProd = (key: string, devFallback: string): string => {
  const value = process.env[key]
  if (value) return value
  if (isDev) return devFallback
  throw new Error(`${key} is required in production`)
}

/**
 * Centralized, type-safe configuration.
 * Validates required env vars at module load — fail-fast in production.
 */
export const config = {
  isDev,
  port: Number(process.env['PORT'] ?? 4000),
  jwt: {
    secret: requireInProd('JWT_SECRET', 'dev-only-jwt-secret-not-for-production!!'),
    issuer: process.env['JWT_ISSUER'] ?? '{{PROJECT_NAME}}-api',
    audience: process.env['JWT_AUDIENCE'] ?? '{{PROJECT_NAME}}-client',
  },
  cors: {
    origin: process.env['CORS_ORIGIN'] ?? 'http://localhost:3000',
  },
  rateLimit: {
    auth: {
      windowMs: Number(process.env['AUTH_RATE_LIMIT_WINDOW_MS'] ?? 60_000),
      limit: Number(process.env['AUTH_RATE_LIMIT_MAX'] ?? 10),
    },
  },
  bodyLimit: {
    maxSize: Number(process.env['MAX_BODY_SIZE'] ?? 1_048_576),
  },
} as const

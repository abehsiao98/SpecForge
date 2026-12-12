import { z } from 'zod'

// Dev-only default: the same database and credentials as the .NET core's appsettings.Development.json.
// Production must set DATABASE_URL (loadConfig refuses to start without it).
// The name gets its own line so that how Biome wraps the URL does not depend on the name's length.
const DEV_DATABASE_NAME = '{{PROJECT_DB_NAME}}'
const DEV_DATABASE_URL = `postgres://postgres:dev-only-postgres-password@localhost:5432/${DEV_DATABASE_NAME}`

export type AppConfig = {
  readonly nodeEnv: 'development' | 'test' | 'production'
  readonly host: string
  readonly port: number
  readonly databaseUrl: string
  readonly corsOrigin: string
  readonly bodyLimitBytes: number
  readonly rateLimitPerMinute: number
}

// Keys are the environment variable names themselves.
// biome-ignore-start lint/style/useNamingConvention: environment variable names
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  // Loopback only, as Kestrel listens on localhost only; a container, or a phone on the LAN,
  // needs HOST=0.0.0.0. 127.0.0.1 rather than `localhost`, which Node may bind to ::1 alone
  // (then 127.0.0.1 and the Android emulator's 10.0.2.2 could not connect).
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(5000),
  DATABASE_URL: z.string().min(1).optional(),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:3000'),
  BODY_LIMIT_BYTES: z.coerce.number().int().positive().default(1_048_576),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(100),
})
// biome-ignore-end lint/style/useNamingConvention: environment variable names

// A bad environment is an invariant violation (typescript.md §7): refuse to start, and say why.
export const loadConfig = (env: Readonly<Record<string, string | undefined>>): AppConfig => {
  const parsed = envSchema.safeParse(env)
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(parsed.error)}`)
  }
  const values = parsed.data
  if (values.NODE_ENV === 'production' && values.DATABASE_URL === undefined) {
    throw new Error('DATABASE_URL must be set in production (security.md §1).')
  }
  if (values.CORS_ORIGIN.includes('*')) {
    throw new Error('CORS_ORIGIN must name an origin; `*` is not allowed (security.md §4).')
  }
  return {
    nodeEnv: values.NODE_ENV,
    host: values.HOST,
    port: values.PORT,
    databaseUrl: values.DATABASE_URL ?? DEV_DATABASE_URL,
    corsOrigin: values.CORS_ORIGIN,
    bodyLimitBytes: values.BODY_LIMIT_BYTES,
    rateLimitPerMinute: values.RATE_LIMIT_PER_MINUTE,
  }
}

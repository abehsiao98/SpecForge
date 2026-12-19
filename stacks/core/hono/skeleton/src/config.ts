import { z } from 'zod'

// Its own line, so how Biome wraps the URL below does not depend on the project name's length.
const DEV_DATABASE_NAME = '{{PROJECT_DB_NAME}}'
const DEV_DATABASE_URL = `postgres://postgres:dev-only-postgres-password@localhost:5432/${DEV_DATABASE_NAME}`

// A project constant, not a setting: the web's is the same one.
export const BUSINESS_TIME_ZONE = '{{BUSINESS_TIME_ZONE}}'

export type AppConfig = {
  readonly nodeEnv: 'development' | 'test' | 'production'
  readonly host: string
  readonly port: number
  readonly databaseUrl: string
  readonly databasePoolMax: number
  readonly databaseConnectTimeoutSeconds: number
  readonly databaseQueryTimeoutSeconds: number
  readonly corsOrigin: string
  readonly bodyLimitBytes: number
  readonly rateLimitPerSecond: number
  readonly requestTimeoutSeconds: number
}

// At most a day: Node runs a timer of more than about 24 days at once.
const timeoutSeconds = z.coerce.number().int().min(1).max(86_400)

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  // Not `localhost`: Node may bind it to ::1 alone, which the Android emulator cannot reach.
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(5000),
  DATABASE_URL: z.string().min(1).optional(),
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
  DATABASE_CONNECT_TIMEOUT_SECONDS: timeoutSeconds.default(15),
  DATABASE_QUERY_TIMEOUT_SECONDS: timeoutSeconds.default(30),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:3000'),
  BODY_LIMIT_BYTES: z.coerce.number().int().positive().default(1_048_576),
  RATE_LIMIT_PER_SECOND: z.coerce.number().int().positive().default(100),
  REQUEST_TIMEOUT_SECONDS: timeoutSeconds.default(30),
})

// A bad environment is an invariant violation, one of the three places typescript.md lets code throw.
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
    databasePoolMax: values.DATABASE_POOL_MAX,
    databaseConnectTimeoutSeconds: values.DATABASE_CONNECT_TIMEOUT_SECONDS,
    databaseQueryTimeoutSeconds: values.DATABASE_QUERY_TIMEOUT_SECONDS,
    corsOrigin: values.CORS_ORIGIN,
    bodyLimitBytes: values.BODY_LIMIT_BYTES,
    rateLimitPerSecond: values.RATE_LIMIT_PER_SECOND,
    requestTimeoutSeconds: values.REQUEST_TIMEOUT_SECONDS,
  }
}

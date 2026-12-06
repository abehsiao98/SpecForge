import { PrismaClient } from '@prisma/client'

let _db: PrismaClient | undefined

const createClient = () =>
  new PrismaClient({
    log: ['error', 'warn'],
  })

/**
 * Lazy-initialized PrismaClient singleton.
 * Defers connection until first property access — required for Testcontainers
 * (DATABASE_URL is set in BeforeAll, after ESM module load).
 */
export const db = new Proxy(
  {} as PrismaClient, // CAST: Proxy facade — real PrismaClient created on first access
  {
    get(_target, prop) {
      if (!_db) {
        _db = createClient()
      }
      return (_db as Record<string | symbol, unknown>)[prop] // CAST: dynamic property access required by Proxy handler
    },
  },
)

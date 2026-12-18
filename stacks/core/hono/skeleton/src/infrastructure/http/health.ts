import type { Health } from '@{{PROJECT_NAME}}/contracts'
import { sql } from 'drizzle-orm'
import type { Hono } from 'hono'
import type { Database } from '../db/client.ts'
import { problemResponse } from './problem.ts'

// Neither is rate limited nor logged: a 429 would read as down and take the instance out of
// service, and a probe every few seconds would bury the log.
export const HEALTH_PATHS: ReadonlySet<string> = new Set(['/health', '/health/ready'])
const READY_REUSE_MS = 1000
const OK: Health = { status: 'ok' }

// /health: the process answers. /health/ready: so does the database. Its check is reused for a
// second, so a probe that keeps calling reaches the database at most once a second.
export const registerHealthRoutes = (app: Hono, db: Database): void => {
  const answers = async (): Promise<boolean> => {
    try {
      await db.execute(sql`select 1`)
      return true
    } catch {
      return false
    }
  }
  let last: { readonly at: number; readonly ready: Promise<boolean> } | undefined
  const isReady = (): Promise<boolean> => {
    const now = performance.now()
    if (last === undefined || now - last.at >= READY_REUSE_MS) last = { at: now, ready: answers() }
    return last.ready
  }
  app.get('/health', (c) => c.json(OK))
  app.get('/health/ready', async (c) => ((await isReady()) ? c.json(OK) : problemResponse(c, 503)))
}

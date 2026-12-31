import { readFileSync } from 'fs' // ✗ lint/style/useNodejsImportProtocol
import { execSync } from 'node:child_process' // ✗ no-restricted-imports
import { createHash, randomUUID } from 'node:crypto' // ✗ no-restricted-imports
import { readFile } from 'node:fs/promises'
import { request } from 'node:https' // ✗ no-restricted-imports
import { basename, join } from 'node:path'
import { env } from 'node:process' // ✗ no-restricted-imports
import { pgEnum } from 'drizzle-orm/pg-core' // ✗ no-restricted-imports
import { z } from 'zod' // ✗ no-restricted-imports
import { loadConfig } from '../../../config.ts' // ✗ no-restricted-imports
import { eq, sql } from 'drizzle-orm'
import { Hono, type Context } from 'hono'
import { setCookie } from 'hono/cookie'
import { HTTPException } from 'hono/http-exception'
import { createDatabase, type Database } from '../../../infrastructure/db/client.ts' // ✗ no-restricted-imports
import { probeItems } from '../../../infrastructure/db/schema/index.ts'
import { inTransaction } from '../../../infrastructure/db/transaction.ts'
import { log } from '../../../infrastructure/http/trace.ts'
import type { AppConfig } from '../../../config.ts'
import { validate } from '../../../infrastructure/http/validate.ts'

type Shape = { readonly name?: string; readonly tags: readonly string[] }

export const emptyCatch = (): void => {
  try {
    readFileSync('x')
  } catch {} // ✗ no-empty
}

export const lostCause = (): string => {
  try {
    return readFileSync('x', 'utf8')
  } catch {
    throw 'broken' // ✗ @typescript-eslint/only-throw-error
  }
}

export const lostError = (): string => {
  try {
    return readFileSync('x', 'utf8')
  } catch (error) {
    console.log(error) // ✗ no-console
    throw new Error('failed') // ✗ preserve-caught-error
  }
}

export const queryInLoop = async (db: Database, ids: readonly string[]): Promise<void> => {
  for (const id of ids) {
    await db.delete(probeItems).where(eq(probeItems.id, id)) // ✗ no-await-in-loop
  }
}

export const queryPerItem = async (db: Database, ids: readonly string[]) =>
  Promise.all(ids.map((id) => db.select().from(probeItems).where(eq(probeItems.id, id)))) // ✗ no-restricted-syntax

export const hiddenError = async (db: Database) => {
  try {
    return await db.select().from(probeItems)
  } catch { // ✗ no-restricted-syntax
    return []
  }
}

export const refusal = (stock: number): void => {
  if (stock < 1) throw new Error('庫存不足') // ✗ no-restricted-syntax
}

export const ownConnection = createDatabase

export const forgotten = (db: Database, ids: readonly string[]): void => {
  ids.forEach(async (id) => { // ✗ @typescript-eslint/no-misused-promises
    await db.delete(probeItems).where(eq(probeItems.id, id))
  })
}

export const unchecked = (raw: string): string => {
  const data = JSON.parse(raw) // ✗ @typescript-eslint/no-unsafe-assignment
  return data.name // ✗ @typescript-eslint/no-unsafe-return
}

export const cast = (value: unknown): Shape => value as Shape // ✗ @typescript-eslint/no-unsafe-type-assertion

export const mutates = (item: { name: string }): void => {
  item.name = 'changed' // ✗ no-param-reassign
}

export const deep = (a: number, b: number): number => {
  if (a > 0) {
    if (b > 0) {
      if (a > b) {
        if (b > 1) { // ✗ max-depth
          return 1
        }
      }
    }
  }
  return a > b ? (a > 1 ? 1 : 2) : 3 // ✗ no-nested-ternary
}

export const indexOf = (list: readonly string[]) => list.indexOf('x') !== -1 // ✗ @typescript-eslint/prefer-includes
export const last = (list: readonly string[]) => list[list.length - 1] // ✗ lint/style/useAtIndex
export const chained = (shape: Shape | undefined) => shape && shape.name // ✗ @typescript-eslint/prefer-optional-chain
export const fallback = (shape: Shape) => shape.name || 'none' // ✗ @typescript-eslint/prefer-nullish-coalescing
export const clone = (shape: Shape): unknown => JSON.parse(JSON.stringify(shape)) // ✗ no-restricted-syntax
export const sorted = (list: string[]) => list.sort() // ✗ no-restricted-syntax
export const assigned = (shape: Shape) => Object.assign({}, shape) // ✗ prefer-object-spread
export const joined = (name: string) => 'hello ' + name // ✗ lint/style/useTemplate
export const deprecated = (text: string) => text.substr(1, 2) // ✗ @typescript-eslint/no-deprecated
export const owns = (value: object) => Object.prototype.hasOwnProperty.call(value, 'x') // ✗ prefer-object-has-own
export const found = (list: readonly string[]) => list.filter((x) => x === 'a')[0] // ✗ @typescript-eslint/prefer-find
export const flattened = (list: readonly string[]) => list.map((x) => [x, x]).flat() // ✗ lint/complexity/useFlatMap
export const starts = (text: string) => text.charAt(0) === 'a' // ✗ @typescript-eslint/prefer-string-starts-ends-with
export const power = (x: number) => Math.pow(x, 2) // ✗ lint/style/useExponentiationOperator
export const waited = (value: Promise<number>) => value.then((n) => n + 1) // ✗ no-restricted-syntax
export const parsed = (text: string) => parseInt(text, 10) // ✗ lint/style/useNumberNamespace

export const counted = (list: readonly string[]): number => {
  let total = 0
  for (let i = 0; i < list.length; i++) total += list[i]?.length ?? 0 // ✗ @typescript-eslint/prefer-for-of
  list.forEach((x) => { // ✗ lint/complexity/noForEach
    total += x.length
  })
  return total
}

export const guessable = () => Math.random() // ✗ no-restricted-syntax
export type Writable = { name: string } // ✗ no-restricted-syntax
export type WritableList = { readonly tags: string[] } // ✗ no-restricted-syntax
class Base {}
export class Child extends Base {} // ✗ no-restricted-syntax

export { counted as default } // ✗ no-restricted-syntax

export const clears = async (db: Database): Promise<void> => {
  await db.delete(probeItems) // ✗ no-restricted-syntax
}
export const archives = async (db: Database) =>
  db.update(probeItems).set({ status: 'archived' }).returning() // ✗ no-restricted-syntax
export const queriesFirst = async (db: Database, ids: readonly string[]) => {
  const queries = ids.map((id) => db.select().from(probeItems).where(eq(probeItems.id, id))) // ✗ no-restricted-syntax
  return Promise.all(queries)
}
export const hidesError = async (db: Database) => db.select().from(probeItems).catch(() => []) // ✗ no-restricted-syntax
export const notAwaited = (db: Database, id: string): void => {
  void db.delete(probeItems).where(eq(probeItems.id, id)).execute() // ✗ @typescript-eslint/no-floating-promises
}
export const refusedByHono = (): void => {
  throw new HTTPException(409, { message: '庫存不足' }) // ✗ no-restricted-syntax
}
const cache = new Map<string, number>() // ✗ no-restricted-syntax
let calls = 0 // ✗ no-restricted-syntax
export const remembers = (key: string): void => {
  calls += 1
  cache.set(key, calls)
}
export const serverHour = (time: Date) => time.getHours() // ✗ no-restricted-syntax
export const oldKey = () => randomUUID()
export const globalKey = () => crypto.randomUUID() // ✗ no-restricted-properties
export const command = (name: string) => execSync(`convert ${name}`)
export const renamed = async ({ db: database }: { readonly db: Database }) => // ✗ no-restricted-syntax
  database.select().from(probeItems)
export const renamedTx = async (db: Database, id: string) =>
  inTransaction(db, async (trx) => { // ✗ no-restricted-syntax
    await trx.delete(probeItems).where(eq(probeItems.id, id))
    return { ok: true, value: id } as const
  })
export const paysInside = async (db: Database, id: string) =>
  inTransaction(db, async (tx) => {
    await fetch('https://pay.example') // ✗ no-restricted-syntax
    await tx.delete(probeItems).where(eq(probeItems.id, id))
    return { ok: true, value: id } as const
  })
export const keepsHalf = async (db: Database, id: string) =>
  db.transaction(async (tx) => { // ✗ no-restricted-syntax
    await tx.delete(probeItems).where(eq(probeItems.id, id))
    return { ok: false, error: '庫存不足' } as const
  })
export const leavesTheTransaction = async (db: Database, id: string) =>
  inTransaction(db, async (tx) => {
    await db.delete(probeItems).where(eq(probeItems.id, id)) // ✗ no-restricted-syntax
    return { ok: true, value: await tx.select().from(probeItems) } as const
  })
export const undoesAll = async (db: Database, id: string, stock: number) =>
  inTransaction(db, async (tx) => { // ✓
    await tx.delete(probeItems).where(eq(probeItems.id, id)) // ✓
    return stock < 1 ? ({ ok: false, error: '庫存不足' } as const) : ({ ok: true, value: id } as const)
  })
export const runsText = async (db: Database, text: string) => db.execute(text) // ✗ no-restricted-syntax
const counter = { count: 0 }
export const counts = (): number => {
  counter.count += 1 // ✗ no-restricted-syntax
  return counter.count
}
export const readsUrl = (c: Context) => new URL(c.req.url).searchParams.get('q') // ✗ no-restricted-syntax
export const readsHeader = (c: Context) => c.req.header('x-user') // ✗ no-restricted-syntax
export const logsPassword = (password: string): void => log('info', { password }) // ✗ no-restricted-syntax
export const openCookie = (c: Context): void => setCookie(c, 'session', 'x', { httpOnly: true }) // ✗ no-restricted-syntax
export const opensCors = (c: Context): void => c.header('Access-Control-Allow-Origin', '*') // ✗ no-restricted-syntax
export const sendsAway = (c: Context, next: string) => c.redirect(next) // ✗ no-restricted-syntax
export const weakHash = (text: string) => createHash('md5').update(text).digest('hex') // ✗ no-restricted-syntax
export const anyPattern = (pattern: string) => new RegExp(pattern) // ✗ no-restricted-syntax
export const blocks = (name: string) => readFileSync(name, 'utf8') // ✗ no-restricted-syntax
export const stops = (): void => process.exit(1) // ✗ no-restricted-properties
export const later = (run: () => void) => setTimeout(run, 1000) // ✗ no-restricted-globals
export const utcDay = (time: Date) => time.toISOString().slice(0, 10) // ✗ no-restricted-syntax
export const utcSplit = (time: Date) => time.toISOString().split('T')[0] // ✗ no-restricted-syntax
export const utcHour = (time: Date) => time.getUTCHours() // ✗ no-restricted-syntax
export const utcZone = (time: Temporal.Instant) => time.toZonedDateTimeISO('UTC') // ✗ no-restricted-syntax
export const written = (time: Date) => time.toISOString() // ✓
export const filtersAll = async (db: Database, name: string) =>
  (await db.select().from(probeItems)).filter((item) => item.name === name) // ✗ no-restricted-syntax
export const filtersSome = async (db: Database, id: string) =>
  (await db.select().from(probeItems).where(eq(probeItems.id, id))).filter((item) => item.name !== '') // ✓
export const updatesFrom = async (db: Database, other: typeof probeItems) =>
  db.update(probeItems).set({ quantity: sql`${probeItems.quantity} - 1` }).from(other).where(eq(probeItems.id, other.id)) // ✓
export const updatesAll = async (db: Database, other: typeof probeItems) =>
  db.update(probeItems).set({ quantity: 0 }).from(other) // ✗ no-restricted-syntax
export const executes = async (db: Database, id: string) => db.select().from(probeItems).where(eq(probeItems.id, id)).execute() // ✓
export const logsEmail = (email: string): void => log('info', { email }) // ✗ no-restricted-syntax
export const logsHeader = (authorization: string): void => log('info', { authorization }) // ✗ no-restricted-syntax
export class Prices { // ✗ no-restricted-syntax
  rounded(price: number): number {
    return Math.ceil(price)
  }
}
export const dropsFailures = async (jobs: readonly Promise<void>[]): Promise<void> => {
  await Promise.allSettled(jobs) // ✗ no-restricted-syntax
}
export const readsFailures = async (jobs: readonly Promise<void>[]) => {
  const results = await Promise.allSettled(jobs) // ✓
  return results.filter((result) => result.status === 'rejected').length
}
export const shadows = (total: number, sizes: readonly number[]) =>
  sizes.map((total) => total + 1).length + total // ✗ lint/suspicious/noShadow
export const spreads = (sizes: readonly string[]) =>
  sizes.reduce<Readonly<Record<string, number>>>((all, size) => ({ ...all, [size]: 1 }), {}) // ✗ lint/performance/noAccumulatingSpread
export const ownSettings = () => loadConfig(env)
export const readsSetting = () => process.env['X'] // ✗ no-restricted-properties
export const status = pgEnum('status', ['on', 'off'])
export const handsOver = async (db: Database, work: Parameters<typeof inTransaction>[1]) => inTransaction(db, work) // ✗ no-restricted-syntax
export const begins = async (db: Database) => db.execute(sql`BEGIN`) // ✗ no-restricted-syntax
export const rawSql = (text: string) => sql.raw(text) // ✗ no-restricted-properties
export const now = () => new Date() // ✗ no-restricted-syntax
export const today = () => Date.now() // ✗ no-restricted-properties
export const answersRaw = (c: Context) => c.json({ id: 1 }) // ✗ no-restricted-syntax
export const keepsOldFields = new Hono().put('/x', validate('json', z.object({ name: z.string() })), (c) => c.notFound()) // ✗ no-restricted-syntax
export const reachesAll = new Hono().use(async (_c, next) => next()) // ✗ no-restricted-syntax
type Outside = AppConfig & { readonly payUrl: string; readonly uploadFolder: string }
export const callsAnywhere = async (url: string) => fetch(url) // ✗ no-restricted-syntax
export const callsAnyHost = async (host: string) => fetch(`https://${host}/orders`) // ✗ no-restricted-syntax
export const extendsHost = async (config: Outside, id: string) => fetch(`${config.payUrl}${id}`) // ✗ no-restricted-syntax
export const callsPay = async (config: Outside, id: string) => fetch(`${config.payUrl}/orders/${id}`) // ✓
export const callsFixed = async (id: string) => fetch(`https://pay.example/orders/${id}`) // ✓
export const callsAround = async (url: string) => globalThis.fetch(url) // ✗ no-restricted-properties
export const ownRequest = (url: string) => request(url)
export const readsAny = async (name: string) => readFile(name) // ✗ no-restricted-syntax
export const readsUp = async (config: Outside, name: string) => readFile(join(config.uploadFolder, name)) // ✗ no-restricted-syntax
export const readsFolder = async (folder: string) => readFile(join(folder, 'a.txt')) // ✗ no-restricted-syntax
export const readsUpload = async (config: Outside, name: string) => readFile(join(config.uploadFolder, basename(name))) // ✓
export const readsOwn = async () => readFile(join(import.meta.dirname, 'mail.html')) // ✓

import { readdirSync, readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { generateDrizzleJson } from 'drizzle-kit/api'
import { sql } from 'drizzle-orm'
import { z } from 'zod'
import config from '../../drizzle.config.ts'
import type { Database } from '../../src/infrastructure/db/client.ts'
import * as schema from '../../src/infrastructure/db/schema/index.ts'

const SNAPSHOTS = new URL('../../drizzle/meta/', import.meta.url)
const IDS = new Set(['id', 'prevId', '_meta'])
const Snapshot = z.record(z.string(), z.unknown())

// As the snapshot file holds it: JSON leaves out what is undefined.
const shapeOf = (snapshot: unknown): z.infer<typeof Snapshot> => {
  const text = JSON.stringify(snapshot)
  const written = Snapshot.parse(JSON.parse(text))
  return Object.fromEntries(Object.entries(written).filter(([key]) => !IDS.has(key)))
}

// drizzle-orm's migrate() does not check this; drizzle-kit's diff could stop to ask about renames.
export const schemaIsMigrated = (): boolean => {
  const snapshotOf = (exports: Record<string, unknown>): unknown =>
    generateDrizzleJson(exports, undefined, undefined, config.casing)
  const last = readdirSync(SNAPSHOTS)
    .filter((name) => name.endsWith('_snapshot.json'))
    .toSorted()
    .at(-1)
  const migrated: unknown =
    last === undefined ? snapshotOf({}) : JSON.parse(readFileSync(new URL(last, SNAPSHOTS), 'utf8'))
  return isDeepStrictEqual(shapeOf(migrated), shapeOf(snapshotOf(schema)))
}

export const postgresImage = (): string => {
  const compose = readFileSync(new URL('../../../../compose.yaml', import.meta.url), 'utf8')
  const image = /^\s*image:\s*(postgres:\S+)\s*$/m.exec(compose)?.[1]
  if (image === undefined) throw new Error('compose.yaml names no postgres image')
  return image
}

export const truncateAllTables = async (db: Database): Promise<void> => {
  const { rows } = await db.execute<{ readonly tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public'`,
  )
  if (rows.length === 0) return
  const tables = sql.join(
    rows.map(({ tablename }) => sql`public.${sql.identifier(tablename)}`),
    sql`, `,
  )
  await db.execute(sql`truncate ${tables} restart identity cascade`)
}

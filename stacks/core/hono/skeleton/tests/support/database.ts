import { readdirSync, readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { generateDrizzleJson } from 'drizzle-kit/api'
import { sql } from 'drizzle-orm'
import config from '../../drizzle.config.ts'
import type { Database } from '../../src/infrastructure/db/client.ts'
import * as schema from '../../src/infrastructure/db/schema/index.ts'

const SNAPSHOTS = new URL('../../drizzle/meta/', import.meta.url)
const IDS = new Set(['id', 'prevId', '_meta'])

// A snapshot as plain JSON, without the ids that tell snapshots apart.
const shapeOf = (snapshot: object): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(JSON.parse(JSON.stringify(snapshot)) as Record<string, unknown>).filter(
      ([key]) => !IDS.has(key),
    ),
  )

// Whether the schema is what the last migration left. drizzle-orm's migrate() does not check this
// (EF Core's does). Unlike drizzle-kit's diff, comparing snapshots never stops to ask about renames.
export const schemaIsMigrated = (): boolean => {
  const snapshotOf = (exports: Record<string, unknown>): object =>
    generateDrizzleJson(exports, undefined, undefined, config.casing)
  const last = readdirSync(SNAPSHOTS)
    .filter((name) => name.endsWith('_snapshot.json'))
    .toSorted()
    .at(-1)
  const migrated: object =
    last === undefined
      ? snapshotOf({})
      : (JSON.parse(readFileSync(new URL(last, SNAPSHOTS), 'utf8')) as object)
  return isDeepStrictEqual(shapeOf(migrated), shapeOf(snapshotOf(schema)))
}

// The development database's image (compose.yaml), so the tests and `just dev` run one PostgreSQL.
export const postgresImage = (): string => {
  const compose = readFileSync(new URL('../../../../compose.yaml', import.meta.url), 'utf8')
  const image = /^\s*image:\s*(postgres:\S+)\s*$/m.exec(compose)?.[1]
  if (image === undefined) throw new Error('compose.yaml names no postgres image')
  return image
}

// Empties every table in the public schema, so each scenario starts from a clean database.
// sql.identifier quotes each table name, so no raw SQL is needed (security.md G-7).
export const truncateAllTables = async (db: Database): Promise<void> => {
  const { rows } = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public'`,
  )
  if (rows.length === 0) return
  const tables = sql.join(
    rows.map(({ tablename }) => sql`public.${sql.identifier(tablename)}`),
    sql`, `,
  )
  await db.execute(sql`truncate ${tables} restart identity cascade`)
}

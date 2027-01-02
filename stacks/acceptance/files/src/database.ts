import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { DatabaseError, Pool, types } from 'pg'
import { type Fields, fieldsOf, isFields, listOf, textOf, type Value } from './bindings.ts'
import { red } from './red.ts'
import { type Change, camel, parentsOf, type Reference, referenceOf } from './reference.ts'
import type { Contract, Tables } from './sources.ts'
import { withMoments } from './time.ts'

// The test database: what an example starts with, and what a deed changed in it.

// As written, not a Date: a day has no time zone.
types.setTypeParser(types.builtins.DATE, (text) => text)
types.setTypeParser(types.builtins.TIMESTAMPTZ, (text) => new Date(text).toISOString())
types.setTypeParser(types.builtins.INT8, Number)
types.setTypeParser(types.builtins.NUMERIC, Number)

type Column = {
  readonly table: string
  readonly name: string
  readonly type: string
  readonly nullable: boolean
  readonly parent: string | null
  readonly parentColumn: string | null
  readonly key: boolean
  readonly generated: boolean
  readonly length: number | null
}
type Row = {
  readonly table: string
  readonly key: string
  readonly values: Fields
}
export type Snapshot = ReadonlyMap<string, Row>
export type Allowed = { readonly mayStay: boolean } & (
  | { readonly kind: 'add'; readonly table: string }
  | { readonly kind: 'delete'; readonly key: string }
  | { readonly kind: 'change'; readonly key: string; readonly column: string }
)

export type Database = {
  readonly empty: () => Promise<void>
  readonly insert: (table: string, given: Fields, now: string) => Promise<void>
  readonly clear: (table: string) => Promise<void>
  readonly remove: (table: string, where: Fields) => Promise<void>
  readonly snapshot: () => Promise<Snapshot>
  readonly resolve: (node: Value) => Value
  readonly allow: (change: Change, before: Snapshot) => readonly Allowed[]
  readonly checkChanges: (before: Snapshot, after: Snapshot, allowed: readonly Allowed[]) => void
  readonly checkData: (wanted: Fields) => Promise<void>
  readonly together: (
    tables: readonly string[],
    sends: readonly (() => Promise<unknown>)[],
  ) => Promise<void>
  // Parents first.
  readonly tables: readonly string[]
  // So many more of each row the table has, of the same parents where it can. False when it has rows and
  // none could be added.
  readonly multiply: (table: string, times: number) => Promise<boolean>
  readonly close: () => Promise<void>
}

const COLUMNS = `
  SELECT c.relname AS "table", a.attname AS name, format_type(a.atttypid, NULL) AS type, NOT a.attnotnull AS nullable,
    p.relname AS parent, pa.attname AS "parentColumn", COALESCE(a.attnum = ANY (k.conkey), false) AS key,
    a.attgenerated <> '' AS generated,
    CASE WHEN a.atttypid = 'varchar'::regtype AND a.atttypmod > 4 THEN a.atttypmod - 4 END AS length
  FROM pg_class c
  JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
  LEFT JOIN pg_constraint k ON k.conrelid = c.oid AND k.contype = 'p'
  LEFT JOIN pg_constraint f ON f.conrelid = c.oid AND f.contype = 'f' AND f.conkey = ARRAY[a.attnum]
  LEFT JOIN pg_class p ON p.oid = f.confrelid
  LEFT JOIN pg_attribute pa ON pa.attrelid = f.confrelid AND pa.attnum = f.confkey[1]
  WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND NOT starts_with(c.relname, '__')
  ORDER BY c.relname, a.attnum`

const TEXT = /^(text|character varying)$/
const FRESH =
  /^(text|character varying|uuid|date|timestamp.*|smallint|integer|bigint|numeric|real|double precision)$/

// Each unique index as it was written: a copy of a row must differ in one of its columns.
const UNIQUES = `
  SELECT t.relname AS "table", pg_get_indexdef(i.indexrelid) AS written
  FROM pg_index i
  JOIN pg_class t ON t.oid = i.indrelid AND t.relnamespace = 'public'::regnamespace
  WHERE i.indisunique`

// Filled in by the core on every write, so a change of the row changes them too.
const STAMPS = ['updated_at', 'version']
const quoted = (name: string): string => `"${name.replaceAll('"', '""')}"`

export const isSame = (one: unknown, other: unknown): boolean =>
  isDeepStrictEqual(withMoments(one), withMoments(other))
export const has = (row: Fields | undefined, wanted: Fields): boolean =>
  row !== undefined &&
  Object.entries(wanted).every(([name, value]) => isSame(row[name] ?? null, value))

export const openDatabase = async (
  url: string,
  { firstChoice, unclear }: Pick<Contract, 'firstChoice' | 'unclear'>,
  model: Tables,
): Promise<Database> => {
  const pool = new Pool({ connectionString: url, max: 6 })
  const { rows: columns } = await pool.query<Column>(COLUMNS)
  const tables = [...new Set(columns.map((column) => column.table))]
  const { rows: uniques } = await pool.query<{
    readonly table: string
    readonly written: string
  }>(UNIQUES)
  const lacking = [...model.keys()].filter((table) => !tables.includes(table))
  // Every row seen in this example, the newest state last: a screen may still show one that is gone.
  let seen: ReadonlyMap<string, Row> = new Map()
  let count = 0

  const columnsOf = (table: string): readonly Column[] => {
    const found = columns.filter((column) => column.table === table)
    if (found.length > 0) return found
    throw lacking.includes(table)
      ? red(`資料庫還沒有資料表 ${table}`)
      : new Error(`資料庫沒有資料表 ${table}`)
  }

  const snapshot = async (): Promise<Snapshot> => {
    const read = tables.map(async (table) => {
      const { rows } = await pool.query<Fields>(`SELECT * FROM ${quoted(table)}`)
      const keys = columnsOf(table).filter((column) => column.key)
      return rows.map((values): Row => {
        const own = keys.length > 0 ? keys.map(({ name }) => values[name]) : values
        return { table, key: `${table} ${JSON.stringify(own)}`, values }
      })
    })
    const now = new Map((await Promise.all(read)).flat().map((row) => [row.key, row]))
    const gone = [...seen].filter(([key]) => !now.has(key))
    seen = new Map([...gone, ...now])
    return now
  }

  const matching = ({ table, where }: Reference): ((row: Row) => boolean) => {
    const wanted = where.map(([column, value]) => [column, textOf(resolve(value))] as const)
    return (row) =>
      row.table === table &&
      wanted.every(([column, value]) => isSame(textOf(row.values[column] ?? null), value))
  }

  const find = (reference: Reference): Row => {
    const found = [...seen.values()].findLast(matching(reference))
    if (found !== undefined) return found
    const named = reference.where.map(([column, value]) => `[${column}=${value}]`).join('')
    throw new Error(`資料裡沒有 ${reference.table}${named}`)
  }

  const resolve = (node: Value): Value => {
    if (typeof node === 'string') {
      const reference = referenceOf(node)
      if (reference?.column === undefined || !tables.includes(reference.table)) return node
      return find(reference).values[reference.column] ?? null
    }
    if (typeof node !== 'object' || node === null) return node
    if (!isFields(node)) return listOf(node).map(resolve)
    return Object.fromEntries(Object.entries(node).map(([name, value]) => [name, resolve(value)]))
  }

  // Optional columns too: a product that clears one by mistake would not show on an empty one. Only a
  // link to another row stays empty, since the link itself means something.
  const defaultOf = async (column: Column, at: string): Promise<unknown> => {
    const { name, type, parent, parentColumn } = column
    if (parent !== null && parentColumn !== null) {
      if (column.nullable) return null
      const from = `SELECT ${quoted(parentColumn)} AS value FROM ${quoted(parent)} LIMIT 1`
      const read = async (): Promise<unknown> =>
        (await pool.query<{ readonly value: unknown }>(from)).rows[0]?.value
      const existing = await read()
      if (existing !== undefined) return existing
      await insert(parent, {}, at)
      return read()
    }
    if (type === 'uuid') return randomUUID()
    if (type === 'boolean') return false
    if (type.startsWith('timestamp')) return at
    if (type === 'date') return at.slice(0, 10)
    if (/^(integer|bigint|smallint|numeric|real|double precision)$/.test(type)) return 1
    if (TEXT.test(type) && !unclear.has(camel(name)))
      return firstChoice.get(camel(name)) ?? `預設 ${count}`
    if (type.endsWith('[]')) return []
    if (type.startsWith('json')) return '[]'
    throw new Error(`不知道 ${column.table}.${name}（${type}）要補什麼值，在綁定的 data 寫明`)
  }

  const insert = async (table: string, given: Fields, now: string): Promise<void> => {
    count += 1
    const own = columnsOf(table)
    const unknown = Object.keys(given).filter((name) => !own.some((column) => column.name === name))
    if (unknown.length > 0) red(`資料庫的 ${table} 還沒有欄位 ${unknown.join('、')}`)
    // An hour before, and in the order the example lists them, so a list by time has one order.
    const at = new Date(Date.parse(now) - 3_600_000 + count * 1000).toISOString()
    const values: unknown[] = []
    for (const column of own) {
      const value = given[column.name]
      const isJson = column.type.startsWith('json')
      if (value === undefined) values.push(await defaultOf(column, at))
      else values.push(isJson ? JSON.stringify(resolve(value)) : resolve(value))
    }
    const names = own.map((column) => quoted(column.name)).join(', ')
    const places = own.map((_, i) => `$${i + 1}`).join(', ')
    await pool.query(`INSERT INTO ${quoted(table)} (${names}) VALUES (${places})`, values)
  }

  const checkOne = (rows: readonly Row[], key: string, want: Value): void => {
    const reference = referenceOf(key)
    if (reference === undefined) columnsOf(key)
    const picked = rows.filter(
      reference === undefined ? (row) => row.table === key : matching(reference),
    )
    if (!isFields(want)) {
      if ((want === 'none') !== (picked.length === 0))
        red(`資料庫裡不應該有 ${key}，實際 ${picked.length} 筆`)
      return
    }
    const fields = fieldsOf(resolve(want))
    if (picked.filter((row) => has(row.values, fields)).length !== 1)
      red(
        `資料庫裡 ${key} 應該有 1 筆 ${JSON.stringify(want)}，實際是 ${JSON.stringify(picked.map((row) => row.values))}`,
      )
  }

  // A value no other row of the table has; of a link, one of the rows it may point to.
  const freshOf = ({ table, name, type, length, parent, parentColumn }: Column): string => {
    const own = quoted(name)
    if (parent !== null && parentColumn !== null) {
      const other = `p.${quoted(parentColumn)}`
      return `(SELECT ${other} FROM ${quoted(parent)} p WHERE r.${own} IS NOT NULL ORDER BY md5(${other}::text || n) LIMIT 1)`
    }
    if (type === 'uuid') return 'gen_random_uuid()'
    if (TEXT.test(type))
      return `left(md5(r.${own} || n || random()), ${Math.min(length ?? 12, 12)})`
    if (type.startsWith('timestamp')) return `r.${own} + n * interval '1 millisecond'`
    if (type === 'date') return `r.${own} + n`
    return `(SELECT max(${own}) FROM ${quoted(table)}) + row_number() OVER ()`
  }
  // The last that is the row's own, since the first often says whose it is; not a word the contract lists.
  const changedBy = (written: string, own: readonly Column[]): Column | undefined => {
    const [, parts = ''] = /\((.*)$/s.exec(written.replace(/ WHERE .*$/s, '')) ?? []
    const named = own.filter(({ name }) => new RegExp(`\\b${name}\\b`).test(parts))
    const free = named.filter(
      ({ name, type, parent }) =>
        parent === null && FRESH.test(type) && !firstChoice.has(camel(name)),
    )
    return free.at(-1) ?? named.findLast(({ parent }) => parent !== null)
  }
  // Parents before their children: a copy may need a parent of its own.
  const inOrder = (left: readonly string[]): readonly string[] => {
    const isFree = (table: string): boolean =>
      !columnsOf(table).some(
        ({ parent }) => parent !== null && parent !== table && left.includes(parent),
      )
    const free = left.filter(isFree)
    // Tables that point at each other have no first one.
    return free.length === 0
      ? left
      : [...free, ...inOrder(left.filter((table) => !free.includes(table)))]
  }
  const multiply = async (table: string, times: number): Promise<boolean> => {
    const own = columnsOf(table).filter((column) => !column.generated)
    const changed = new Set(
      uniques
        .filter((unique) => unique.table === table)
        .map(({ written }) => changedBy(written, own)),
    )
    const names = own.map(({ name }) => quoted(name)).join(', ')
    const values = own
      .map((column) => (changed.has(column) ? freshOf(column) : `r.${quoted(column.name)}`))
      .join(', ')
    const copies = `INSERT INTO ${quoted(table)} (${names}) OVERRIDING SYSTEM VALUE SELECT ${values} FROM ${quoted(table)} r, generate_series(1, $1::int) n ON CONFLICT DO NOTHING`
    try {
      const { rowCount } = await pool.query(copies, [times])
      if ((rowCount ?? 0) > 0) return true
    } catch (error) {
      // A rule of the table's own refuses the copies.
      if (!(error instanceof DatabaseError)) throw error
    }
    const { rows } = await pool.query(`SELECT 1 FROM ${quoted(table)} LIMIT 1`)
    return rows.length === 0
  }

  const nameOf = (key: string): string => {
    const row = seen.get(key)
    return row === undefined ? key : `${row.table} 的 ${JSON.stringify(row.values)}`
  }

  return {
    empty: async () => {
      seen = new Map()
      count = 0
      if (tables.length === 0) return
      await pool.query(`TRUNCATE ${tables.map(quoted).join(', ')} RESTART IDENTITY CASCADE`)
    },
    insert,
    clear: async (table) => {
      columnsOf(table)
      await pool.query(`DELETE FROM ${quoted(table)}`)
    },
    remove: async (table, where) => {
      const names = Object.keys(where)
      columnsOf(table)
      const { rowCount } = await pool.query(
        `DELETE FROM ${quoted(table)} WHERE ${names.map((name, i) => `${quoted(name)} = $${i + 1}`).join(' AND ')}`,
        Object.values(where).map(resolve),
      )
      if (rowCount !== 1)
        throw new Error(`要刪的 ${table} ${JSON.stringify(where)} 有 ${rowCount ?? 0} 筆`)
    },
    snapshot,
    resolve,
    allow: (change, before) => {
      if (change.kind === 'add') return [change]
      const { mayStay, row } = change
      const key = [...before.values()].findLast(matching(row))?.key
      if (key === undefined) {
        if (mayStay) return []
        throw new Error(`動作之前就沒有 changes 說的那一筆 ${row.table}，可能不會發生的後面加 ?`)
      }
      return change.kind === 'delete'
        ? [{ kind: 'delete', key, mayStay }]
        : [{ kind: 'change', key, column: row.column ?? '', mayStay }]
    },
    // Nothing changed that the example does not tell of, and all it tells of did.
    checkChanges: (before, after, allowed) => {
      const touched = new Set(allowed.flatMap((one) => (one.kind === 'add' ? [] : [one.key])))
      const moved = [...before.values(), ...after.values()].filter(
        ({ key }) => touched.has(key) || !before.has(key),
      )
      const parents = parentsOf(columns, moved, [...before.values()])
      for (const table of tables) {
        const added = [...after.values()].filter(
          (row) => row.table === table && !before.has(row.key),
        )
        const told = allowed.filter((one) => one.kind === 'add' && one.table === table)
        const least = told.filter((one) => !one.mayStay).length
        if (added.length > told.length || added.length < least)
          red(
            `${table} 多了 ${added.length} 筆，例子說的是 ${told.length} 筆：${JSON.stringify(added.map((row) => row.values))}`,
          )
      }
      for (const [key, old] of before) {
        const row = after.get(key)
        const own = allowed.filter((one) => one.kind !== 'add' && one.key === key)
        if (row === undefined) {
          if (!own.some((one) => one.kind === 'delete')) red(`例子沒說會刪掉 ${nameOf(key)}`)
        } else {
          if (own.some((one) => one.kind === 'delete' && !one.mayStay))
            red(`例子說會刪掉，還在：${nameOf(key)}`)
          const still = own.flatMap((one) =>
            one.kind === 'change' &&
            !one.mayStay &&
            isDeepStrictEqual(row.values[one.column], old.values[one.column])
              ? [one.column]
              : [],
          )
          if (still.length > 0)
            red(`例子說會改到 ${nameOf(key)} 的 ${still.join('、')}，值還是一樣`)
          const may = [
            ...own.flatMap((one) => (one.kind === 'change' ? [one.column, ...STAMPS] : [])),
            ...(parents.has(key) ? STAMPS : []),
          ]
          const wrong = Object.keys(row.values).filter(
            (name) => !may.includes(name) && !isDeepStrictEqual(row.values[name], old.values[name]),
          )
          if (wrong.length > 0) red(`例子沒說會改到 ${nameOf(key)} 的 ${wrong.join('、')}`)
        }
      }
    },
    checkData: async (wanted) => {
      const rows = [...(await snapshot()).values()]
      for (const [key, want] of Object.entries(wanted)) checkOne(rows, key, want)
    },
    // Writes wait at the lock, reads do not: every request has read what it decides on before any of
    // them writes, so one that reads and then writes loses the race each time, not now and then.
    together: async (names, sends) => {
      const gate = await pool.connect()
      let left = sends.length
      try {
        await gate.query('BEGIN')
        if (names.length > 0)
          await gate.query(`LOCK TABLE ${names.map(quoted).join(', ')} IN EXCLUSIVE MODE`)
        // Settled, not awaited one by one: one that fails while the others still wait is heard at once.
        const all = Promise.allSettled(
          sends.map(async (send) => {
            try {
              await send()
            } finally {
              left -= 1
            }
          }),
        )
        const waiting = async (): Promise<number> => {
          // Not in the gate's own transaction, which goes on seeing the connections it saw first.
          const { rows } = await pool.query<{ readonly n: number }>(
            "SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'",
          )
          return rows[0]?.n ?? 0
        }
        for (const end = Date.now() + 10_000; (await waiting()) < left && Date.now() < end; ) {
          await new Promise((resolve_) => setTimeout(resolve_, 10))
        }
        await gate.query('COMMIT')
        const failed = (await all).find((one) => one.status === 'rejected')
        if (failed !== undefined) throw failed.reason
      } finally {
        gate.release()
      }
    },
    tables: inOrder(tables),
    multiply,
    close: () => pool.end(),
  }
}

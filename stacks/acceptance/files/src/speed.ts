import { DatabaseError, Pool } from 'pg'
import { z } from 'zod'
import { type Asked, comparedIn } from './growth.ts'

// What a request asked the database, as the database itself counts it (pg_stat_statements, which
// compose.yaml loads): the same for every core, and nothing in the product has to help.

export type Meter = {
  readonly measure: <T>(
    work: () => Promise<T>,
  ) => Promise<{ readonly result: T; readonly asked: readonly Asked[] }>
  // The filters and orders of all it measured that no index helps.
  readonly unindexed: () => Promise<readonly string[]>
  readonly close: () => Promise<void>
}

// Reads alone: a core may write many rows one statement each and still send them together. What a
// database client asks for itself, such as the types there are, is not the product's.
const READS = `
  SELECT query, calls::int AS calls, rows::int AS rows FROM pg_stat_statements
  WHERE dbid = (SELECT oid FROM pg_database WHERE datname = $1) AND toplevel
    AND query ~* '^\\s*(--[^\\n]*\\n\\s*)*(select|with)\\y' AND query !~ 'pg_(type|catalog|namespace|class)'`

type Plan = {
  readonly 'Node Type': string
  readonly 'Relation Name'?: string | undefined
  readonly Filter?: string | undefined
  readonly 'Sort Key'?: readonly string[] | undefined
  readonly Plans?: readonly Plan[] | undefined
}
const plan: z.ZodType<Plan> = z.lazy(() =>
  z.object({
    'Node Type': z.string(),
    'Relation Name': z.string().optional(),
    Filter: z.string().optional(),
    'Sort Key': z.array(z.string()).optional(),
    Plans: z.array(plan).optional(),
  }),
)
const plans = z.array(z.object({ 'QUERY PLAN': z.array(z.object({ Plan: plan })) }))
const nodesOf = (node: Plan): readonly Plan[] => [node, ...(node.Plans ?? []).flatMap(nodesOf)]

// The first column of every index, as table.column: with a condition of its own, or in another order of
// NULLs, the plan of a query without its values does not show that it helps.
const INDEXED = `
  SELECT t.relname || '.' || a.attname AS name
  FROM pg_index i
  JOIN pg_class t ON t.oid = i.indrelid AND t.relnamespace = 'public'::regnamespace
  JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = i.indkey[0]`

// Told to use an index wherever there is one, it still reads the whole table, or sorts all of it for
// one page. Of a join it depends on the data which plan is right.
const lackingIn = (root: Plan, indexed: ReadonlySet<string>): readonly string[] => {
  const nodes = nodesOf(root)
  const [table, ...others] = new Set(nodes.flatMap((node) => node['Relation Name'] ?? []))
  if (table === undefined || others.length > 0) return []
  const isLacking = (names: readonly string[]): boolean =>
    names.length > 0 && !names.some((name) => indexed.has(`${table}.${name}`))
  const isPage = nodes.some((node) => node['Node Type'] === 'Limit')
  return nodes.flatMap((node) => {
    const sorted = /^(\w+)( DESC)?( NULLS \w+)?$/.exec(node['Sort Key']?.[0] ?? '')?.[1]
    if (node['Node Type'] === 'Sort' && isPage && sorted !== undefined && isLacking([sorted]))
      return [`${table} 的排序 ${sorted}`]
    const names = node['Node Type'] === 'Seq Scan' ? comparedIn(node.Filter ?? '') : []
    return isLacking(names) ? [`${table} 的篩選 ${names.join('、')}`] : []
  })
}

export const openMeter = async (server: string, database: string): Promise<Meter> => {
  const admin = new Pool({ connectionString: `${server}/postgres`, max: 1 })
  const own = new Pool({ connectionString: `${server}/${database}`, max: 1 })
  const { rows: settings } = await admin.query<{ readonly loaded: string }>(
    "SELECT current_setting('shared_preload_libraries') AS loaded",
  )
  if (settings[0]?.loaded.includes('pg_stat_statements') !== true)
    throw new Error(
      '環境沒起來：compose.yaml 的 db-test 少了 command: postgres -c shared_preload_libraries=pg_stat_statements，加上後重開容器',
    )
  await admin.query('CREATE EXTENSION IF NOT EXISTS pg_stat_statements')
  const seen = new Set<string>()
  return {
    measure: async (work) => {
      await admin.query(
        'SELECT pg_stat_statements_reset(0, (SELECT oid FROM pg_database WHERE datname = $1), 0)',
        [database],
      )
      const result = await work()
      const { rows: asked } = await admin.query<Asked>(READS, [database])
      for (const { query } of asked) seen.add(query)
      return { result, asked }
    },
    unindexed: async () => {
      await own.query('SET enable_seqscan = off; SET enable_sort = off; SET enable_bitmapscan = on')
      const { rows: names } = await own.query<{ readonly name: string }>(INDEXED)
      const indexed = new Set(names.map(({ name }) => name))
      const found: string[] = []
      for (const query of seen) {
        try {
          const { rows } = await own.query(`EXPLAIN (GENERIC_PLAN, FORMAT JSON) ${query}`)
          const told = plans.parse(rows).flatMap((row) => row['QUERY PLAN'])
          found.push(...told.flatMap((one) => lackingIn(one.Plan, indexed)))
        } catch (error) {
          // A value's type cannot always be told without the value: that one goes unchecked.
          if (!(error instanceof DatabaseError)) throw error
        }
      }
      return [...new Set(found)]
    },
    close: async () => {
      await admin.end()
      await own.end()
    },
  }
}

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'

// The three things a binding may name: the contract's operations and fields, the data model's tables
// and columns, and what the prototype shows.

type Schema = {
  readonly ['$ref']?: string | undefined
  readonly properties?: Readonly<Record<string, Schema>> | undefined
  readonly allOf?: readonly Schema[] | undefined
  readonly items?: Schema | undefined
  readonly enum?: readonly unknown[] | undefined
}
const schema: z.ZodType<Schema> = z.lazy(() =>
  z.object({
    ['$ref']: z.string().optional(),
    properties: z.record(z.string(), schema).optional(),
    allOf: z.array(schema).optional(),
    items: schema.optional(),
    enum: z.array(z.unknown()).optional(),
  }),
)
const parameter = z.object({
  ['$ref']: z.string().optional(),
  name: z.string().optional(),
  in: z.string().optional(),
})
const content = z.record(z.string(), z.object({ schema: schema.optional() })).optional()
const operation = z.object({
  operationId: z.string().optional(),
  parameters: z.array(parameter).optional(),
  security: z.array(z.unknown()).optional(),
  requestBody: z.object({ content }).optional(),
  responses: z.record(z.string(), z.object({ ['$ref']: z.string().optional(), content })),
})
const METHODS = ['get', 'post', 'put', 'delete'] as const
const contractFile = z.object({
  paths: z.record(
    z.string(),
    z.object({
      parameters: z.array(parameter).optional(),
      get: operation.optional(),
      post: operation.optional(),
      put: operation.optional(),
      delete: operation.optional(),
    }),
  ),
  components: z.object({
    schemas: z.record(z.string(), schema),
    parameters: z.record(z.string(), parameter).optional(),
    responses: z.record(z.string(), z.object({ content })).optional(),
  }),
})

export type Operation = {
  readonly id: string
  readonly method: string
  readonly path: string
  readonly pathNames: readonly string[]
  readonly queryNames: readonly string[]
  readonly bodyFields: readonly string[]
  readonly statuses: readonly number[]
  // security: []. It is called without a login, as a stranger does.
  readonly isPublic: boolean
  // Of any of its answers, and of the rows of a list it answers.
  readonly answerFields: readonly string[]
  readonly rowFields: readonly string[]
}
export type Contract = {
  readonly operations: ReadonlyMap<string, Operation>
  // The first value the contract lists for a field of this name.
  readonly firstChoice: ReadonlyMap<string, string>
  // Names the contract gives to fields of different lists: an order's status is not a payment's.
  readonly unclear: ReadonlySet<string>
}

const nameOf = (ref: string): string => ref.slice(ref.lastIndexOf('/') + 1)

export const readContract = (file: string): Contract => {
  const { paths, components } = contractFile.parse(JSON.parse(readFileSync(file, 'utf8')))
  const resolve = (node: Schema | undefined): Schema | undefined =>
    node?.$ref === undefined ? node : resolve(components.schemas[nameOf(node.$ref)])
  const propertiesOf = (node: Schema | undefined): readonly (readonly [string, Schema])[] => {
    const found = resolve(node)
    if (found === undefined) return []
    return [...Object.entries(found.properties ?? {}), ...(found.allOf ?? []).flatMap(propertiesOf)]
  }
  // One that may be null is written as allOf with its $ref.
  const choicesOf = (node: Schema | undefined): readonly unknown[] => {
    const found = resolve(node)
    return found?.enum ?? (found?.allOf ?? []).flatMap(choicesOf)
  }
  const parameterOf = (node: z.infer<typeof parameter>): z.infer<typeof parameter> =>
    node.$ref === undefined ? node : (components.parameters?.[nameOf(node.$ref)] ?? node)
  const operations = Object.entries(paths).flatMap(([path, item]) =>
    METHODS.flatMap((method): readonly Operation[] => {
      const found = item[method]
      if (found?.operationId === undefined) return []
      const parameters = [...(item.parameters ?? []), ...(found.parameters ?? [])].map(parameterOf)
      const named = (place: string): readonly string[] =>
        parameters.flatMap((p) => (p.in === place && p.name !== undefined ? [p.name] : []))
      const answers = Object.values(found.responses)
        .map((r) => (r.$ref === undefined ? r : (components.responses?.[nameOf(r.$ref)] ?? r)))
        .flatMap((r) =>
          Object.values(r.content ?? {}).flatMap((media) => propertiesOf(media.schema)),
        )
      return [
        {
          id: found.operationId,
          isPublic: found.security?.length === 0,
          method: method.toUpperCase(),
          path,
          pathNames: named('path'),
          queryNames: named('query'),
          bodyFields: Object.values(found.requestBody?.content ?? {}).flatMap((media) =>
            propertiesOf(media.schema).map(([name]) => name),
          ),
          statuses: Object.keys(found.responses).map(Number),
          answerFields: answers.map(([name]) => name),
          rowFields: answers
            .filter(([name]) => name === 'items')
            .flatMap(([, list]) => propertiesOf(resolve(list)?.items).map(([name]) => name)),
        },
      ]
    }),
  )
  const choices = Object.values(components.schemas)
    .flatMap(propertiesOf)
    .flatMap(([name, node]) => {
      const values = choicesOf(node)
      const [first] = values
      return typeof first === 'string' ? [{ name, first, list: JSON.stringify(values) }] : []
    })
  const isUnclear = ({ name, list }: { readonly name: string; readonly list: string }): boolean =>
    choices.some((other) => other.name === name && other.list !== list)
  return {
    operations: new Map(operations.map((o) => [o.id, o])),
    firstChoice: new Map(choices.map(({ name, first }) => [name, first])),
    unclear: new Set(choices.filter(isUnclear).map(({ name }) => name)),
  }
}

export type Tables = ReadonlyMap<string, ReadonlySet<string>>

// The tables and columns of a DBML file; its blocks inside a table (Indexes, Note) are not columns.
export const readTables = (file: string): Tables => {
  const tables = new Map<string, Set<string>>()
  const blocks: string[] = []
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.replace(/\/\/.*$/, '').trim()
    const table = /^Table\s+"?([\w.]+)"?.*\{$/i.exec(line)?.[1]
    const [current = ''] = blocks
    if (table !== undefined) {
      blocks.push(table)
      tables.set(table, new Set())
    } else if (line.endsWith('{')) blocks.push('')
    else if (line === '}') blocks.pop()
    else if (blocks.length === 1) {
      const column = /^"?(\w+)"?\s+\S/.exec(line)?.[1]
      if (column !== undefined) tables.get(current)?.add(column)
    }
  }
  return tables
}

export type Prototype = { readonly folder: string; readonly text: string }

// The rounds' prototypes: the text of all of them, and the newest one's folder.
export const readPrototype = (plans: string): Prototype | undefined => {
  const folders = (existsSync(plans) ? readdirSync(plans).toSorted() : [])
    .map((round) => join(plans, round, 'ui'))
    .filter((one) => existsSync(join(one, 'index.html')))
  const folder = folders.at(-1)
  if (folder === undefined) return undefined
  const text = folders
    .flatMap((one) =>
      readdirSync(one)
        .filter((file) => /\.(html|js)$/.test(file))
        .map((file) => readFileSync(join(one, file), 'utf8')),
    )
    .join('\n')
  return { folder, text }
}

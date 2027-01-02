import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import { z } from 'zod'

// bindings.yaml: how each sentence of the Gherkin is done and checked at every end. Only the contract's
// operations and fields, the data model's tables and columns and the names the prototype shows appear
// in it; no conditions, loops or function names. An unknown key is refused, so a misspelt check
// cannot pass unread.

export type Value =
  string | number | boolean | null | readonly Value[] | { readonly [key: string]: Value }
export type Fields = Readonly<Record<string, Value>>

export const isFields = (node: unknown): node is Fields =>
  typeof node === 'object' && node !== null && !Array.isArray(node)
export const fieldsOf = (node: Value): Fields => {
  if (isFields(node)) return node
  throw new Error(`應該寫成 { 欄位: 值 }：${JSON.stringify(node)}`)
}
export const isList = (node: Value): node is readonly Value[] => Array.isArray(node)
export const listOf = (node: Value): readonly Value[] => (isList(node) ? node : [node])
export const textOf = (node: Value): string =>
  typeof node === 'object' && node !== null ? JSON.stringify(node) : String(node ?? '')

export const value: z.ZodType<Value> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(value),
    z.record(z.string(), value),
  ]),
)
const fields = z.record(z.string(), value)
// An empty check passes whatever the product does.
const some = <T extends object>(kind: z.ZodType<T>): z.ZodType<T> =>
  kind.refine((node) => Object.keys(node).length > 0, '寫明要檢查什麼，不能是空的')
const words = z.string().min(1)
const scalar = z.union([z.string(), z.number(), z.boolean(), z.null()])
const skip = z.strictObject({ skip: z.string().min(1) })

const request = {
  call: z.string(),
  path: fields.exactOptional(),
  query: fields.exactOptional(),
  body: fields.exactOptional(),
}
const coreAction = z.union([
  z.strictObject(request),
  // The same moment, by different people: every request is held until all have reached the database.
  z.strictObject({ together: z.array(z.strictObject(request)).min(2) }),
])
const coreCheck = z.strictObject({
  // Without it the check reads what the action before it answered.
  call: request.call.exactOptional(),
  path: request.path,
  query: request.query,
  status: z.number().exactOptional(),
  // Of a `together`, in any order.
  statuses: z.array(z.number()).exactOptional(),
  // The field a 400 names, or { field: what the user is told }.
  field: z.union([words, some(z.record(words, words))]).exactOptional(),
  response: some(fields).exactOptional(),
  row: some(fields).exactOptional(),
  noRow: some(fields).exactOptional(),
  // The rows' values from first to last, by field.
  list: some(z.record(z.string(), z.array(value))).exactOptional(),
  // Why no text says what was wrong, of a refusal that is not a 400.
  noDetail: words.exactOptional(),
})

const deed = z.strictObject({
  open: z.string().exactOptional(),
  within: z.string().exactOptional(),
  // By the field's label, whichever control the product uses for it.
  fill: z.record(z.string(), scalar).exactOptional(),
  click: z.string().exactOptional(),
  // The only checkbox of the row `within` names.
  check: z.union([z.boolean(), z.string()]).exactOptional(),
  // An action of packages/acceptance/actions.ts.
  use: z.string().exactOptional(),
  with: fields.exactOptional(),
})
const webAction = z.strictObject({ do: z.array(deed).min(1) })
// Once for each row of the sentence's table, in a list; only as written, before plan.ts puts the rows in.
const eachOf = <T extends z.ZodType>(kind: T) => z.strictObject({ each: kind })
const deedsWritten = z.array(z.union([deed, eachOf(z.union([deed, z.array(deed).min(1)]))])).min(1)
const rowsWritten = z.array(z.union([z.string(), eachOf(z.string())]))
const webCheck = z.strictObject({
  do: z.array(deed).min(1).exactOptional(),
  within: z.string().exactOptional(),
  see: words.exactOptional(),
  notSee: words.exactOptional(),
  alert: words.exactOptional(),
  noAlert: z.literal(true).exactOptional(),
  checked: z.union([z.boolean(), z.string()]).exactOptional(),
  // The rows from first to last, as { the list's name: rows } on a page with several lists.
  list: z
    .union([
      z.array(z.string()),
      z
        .record(z.string(), z.array(z.string()))
        .refine((lists) => Object.keys(lists).length === 1, '一次只檢查一個清單'),
    ])
    .exactOptional(),
  value: some(z.record(z.string(), scalar)).exactOptional(),
  enabled: words.exactOptional(),
  disabled: words.exactOptional(),
})

const step = z.strictObject({
  step: z.string(),
  clock: z.string().exactOptional(),
  empty: z.array(z.string()).exactOptional(),
  data: fields.exactOptional(),
  times: z.string().exactOptional(),
  delete: z.record(z.string(), fields).exactOptional(),
  rejected: z.literal(true).exactOptional(),
  // +todos adds one, -todos[title=…] deletes it, todos[title=…].completed changes that column. With a ?
  // after it, it may also not happen. { each: … } is one for each row of the sentence's table.
  changes: z.array(z.union([z.string(), z.strictObject({ each: z.string() })])).exactOptional(),
  core: z.union([skip, coreAction, coreCheck]).exactOptional(),
  web: z
    .union([
      skip,
      z.strictObject({ do: deedsWritten }),
      webCheck.extend({
        do: deedsWritten.exactOptional(),
        list: z.union([rowsWritten, z.record(z.string(), rowsWritten)]).exactOptional(),
      }),
    ])
    .exactOptional(),
})

const bindingsFile = z.strictObject({
  // Who a sentence may start with: each one gets a browser of their own.
  people: z.array(z.string()).min(1),
  // The page a web example starts on when no sentence opened one.
  start: z.string(),
  // Words of the Gherkin that stand for a value: { state: { 已完成: true } }.
  words: z.record(z.string(), z.record(z.string(), scalar)).default({}),
  steps: z.array(step),
  // New examples an end passes before anything is built for them, and why that is right: for just accept-red.
  green: z
    .array(z.strictObject({ example: z.string(), end: z.enum(['core', 'web']), why: words }))
    .exactOptional(),
})

export type Binding = z.infer<typeof step>
export type Bindings = z.infer<typeof bindingsFile>
export type Request = z.infer<z.ZodObject<typeof request>>
export type Deed = z.infer<typeof deed>
export type CoreCheck = z.infer<typeof coreCheck>
export type WebCheck = z.infer<typeof webCheck>

export const CORE_ACTION = z.union([skip, coreAction])
export const CORE_CHECK = z.union([skip, coreCheck])
export const WEB_ACTION = z.union([skip, webAction])
export const WEB_CHECK = z.union([skip, webCheck])

export const readBindings = (file: string): Bindings => {
  const parsed = bindingsFile.safeParse(parse(readFileSync(file, 'utf8')))
  if (!parsed.success) throw new Error(`${file} 寫法不對：\n${z.prettifyError(parsed.error)}`)
  return parsed.data
}

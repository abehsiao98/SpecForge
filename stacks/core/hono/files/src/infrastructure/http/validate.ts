import { refusalText } from '@{{PROJECT_NAME}}/shared/refusal-text'
import { err, ok, type Result } from '@{{PROJECT_NAME}}/shared/result'
import type { Context } from 'hono'
import { z } from 'zod'
import { problemResponse } from './problem.ts'

z.config({ localeError: refusalText })

type Issue = {
  readonly message: string
  readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[] | undefined
}

const VALIDATION_TITLE = 'One or more validation errors occurred.'
const JSON_MEDIA_TYPE = /^application\/([\w.-]+\+)?json$/i

const isJson = (contentType: string | undefined): boolean =>
  JSON_MEDIA_TYPE.test((contentType ?? '').split(';')[0]?.trim() ?? '')

// Keys are contract field paths (shared.yaml `errors`): `name`, `address.street`, `items[0].name`.
const fieldKey = (path: Issue['path']): string =>
  (path ?? []).reduce<string>((key, segment) => {
    const part = typeof segment === 'object' ? segment.key : segment
    if (typeof part === 'number') return `${key}[${part}]`
    return key === '' ? String(part) : `${key}.${String(part)}`
  }, '')

// More than anyone reads, and an answer larger than the request.
const MOST_ERRORS = 100

// A field's first error only: a blank name is too short, and then also fails its pattern.
const toFieldErrors = (issues: readonly Issue[]): Record<string, string[]> => {
  const errors = new Map<string, string[]>()
  for (const { path, message } of issues) {
    if (errors.size === MOST_ERRORS) break
    const key = fieldKey(path)
    if (!errors.has(key)) errors.set(key, [message])
  }
  return Object.fromEntries(errors)
}

const UNLISTED = '沒有這個欄位。'
const UNSTORABLE = '文字裡有不能存的字元。'

// The schema under .optional(), .nullable() and .default().
export const innerSchema = (schema: z.core.$ZodType): z.core.$ZodType =>
  schema instanceof z.ZodOptional ||
  schema instanceof z.ZodNullable ||
  schema instanceof z.ZodDefault ||
  schema instanceof z.ZodLazy
    ? innerSchema(schema.unwrap())
    : schema

// What zod lets through: it drops a field the contract does not list, and PostgreSQL stores no text
// with a NUL or half of a surrogate pair. Without a schema, only the text is looked at.
const missedIssues = (
  schema: z.core.$ZodType | undefined,
  sent: unknown,
  path: readonly PropertyKey[],
): Issue[] => {
  if (typeof sent === 'string') {
    return sent.includes('\0') || !sent.isWellFormed() ? [{ message: UNSTORABLE, path }] : []
  }
  if (typeof sent !== 'object' || sent === null) return []
  const inner = schema === undefined ? undefined : innerSchema(schema)
  if (Array.isArray(sent)) {
    const element = inner instanceof z.ZodArray ? inner.element : undefined
    return sent.flatMap((item: unknown, index) => missedIssues(element, item, [...path, index]))
  }
  const shape: z.core.$ZodShape | undefined = inner instanceof z.ZodObject ? inner.shape : undefined
  return Object.entries(sent).flatMap(([key, value]) =>
    shape === undefined || Object.hasOwn(shape, key)
      ? missedIssues(shape?.[key], value, [...path, key])
      : [{ message: UNLISTED, path: [...path, key] }],
  )
}

const NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?$/

// A path or query value arrives as text: the number or boolean the contract declares is read from it.
const fromText = (schema: z.core.$ZodType | undefined, text: unknown): unknown => {
  const inner = schema === undefined ? undefined : innerSchema(schema)
  if (inner instanceof z.ZodArray) {
    return (Array.isArray(text) ? text : [text]).map((item: unknown) =>
      fromText(inner.element, item),
    )
  }
  if (typeof text !== 'string') return text
  if (inner instanceof z.ZodNumber && NUMBER.test(text)) return Number(text)
  if (inner instanceof z.ZodBoolean && (text === 'true' || text === 'false')) return text === 'true'
  return text
}

export type Replacement<T> = {
  [K in keyof T]-?: undefined extends T[K] ? Exclude<T[K], undefined> | null : T[K]
}

// A PUT replaces the whole resource: an optional field it leaves out is cleared (null),
// where Drizzle's set() would skip it (undefined) and keep the old value.
export const replacement = (schema: z.core.$ZodType, body: unknown): unknown => {
  const inner = innerSchema(schema)
  if (!(inner instanceof z.ZodObject) || typeof body !== 'object' || body === null) return body
  const keys = Object.keys(inner.shape)
  return Object.fromEntries(keys.map((key) => [key, Reflect.get(body, key) ?? null]))
}

const refusal = (c: Context, issues: readonly Issue[]): Response =>
  problemResponse(c, 400, { title: VALIDATION_TITLE, errors: toFieldErrors(issues) })

type Parameters = { readonly params: unknown; readonly query: unknown }

// The path's and the query's values, each as the contract's type. A query value the contract does not
// list is ignored, as any server ignores it.
export const readParameters = (
  c: Context,
  schemas: {
    readonly params: z.ZodObject | undefined
    readonly query: z.ZodObject | undefined
  },
): Result<Parameters, Response> => {
  const query = Object.fromEntries(
    Object.entries(c.req.queries()).map(([key, texts]) => [
      key,
      texts?.length === 1 ? texts[0] : texts,
    ]),
  )
  const issues: Issue[] = []
  const read = (
    schema: z.ZodObject | undefined,
    sent: Readonly<Record<string, unknown>>,
  ): unknown => {
    if (schema === undefined) return undefined
    const shape: z.core.$ZodShape = schema.shape
    const values = Object.entries(sent).map(([key, text]) => [
      key,
      fromText(Object.hasOwn(shape, key) ? shape[key] : undefined, text),
    ])
    const { data, error } = schema.safeParse(Object.fromEntries(values))
    issues.push(...missedIssues(undefined, data, []), ...(error?.issues ?? []))
    return data
  }
  const found = { params: read(schemas.params, c.req.param()), query: read(schemas.query, query) }
  return issues.length === 0 ? ok(found) : err(refusal(c, issues))
}

// As deep as .NET reads JSON. What goes through a value calls itself once a level, and the stack ends.
const DEEPEST = 64
const isTooDeep = (value: unknown, level = 1): boolean =>
  typeof value === 'object' &&
  value !== null &&
  (level > DEEPEST || Object.values(value).some((item) => isTooDeep(item, level + 1)))

const parsed = (text: string): Result<unknown, undefined> => {
  try {
    const value: unknown = JSON.parse(text)
    return isTooDeep(value) ? err(undefined) : ok(value)
  } catch {
    return err(undefined)
  }
}

export const readBody = async (
  c: Context,
  schema: z.ZodType,
): Promise<Result<unknown, Response>> => {
  const text = await c.req.text()
  if (text === '') {
    const { success, data } = schema.safeParse(undefined)
    return success ? ok(data) : err(problemResponse(c, 400))
  }
  if (!isJson(c.req.header('Content-Type'))) return err(problemResponse(c, 415))
  const sent = parsed(text)
  if (!sent.ok) return err(problemResponse(c, 400))
  const { data, error } = schema.safeParse(sent.value)
  const issues = [...missedIssues(schema, sent.value, []), ...(error?.issues ?? [])]
  return issues.length === 0 ? ok(data) : err(refusal(c, issues))
}

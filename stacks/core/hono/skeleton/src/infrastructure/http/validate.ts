import type { Context, ValidationTargets } from 'hono'
import { validator } from 'hono/validator'
import { z } from 'zod'
import { problemResponse } from './problem.ts'

z.config(z.locales.zhTW())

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

// A field's first error only: a blank name is too short, and then also fails its pattern.
const toFieldErrors = (issues: readonly Issue[]): Record<string, string[]> => {
  const errors = new Map<string, string[]>()
  for (const { path, message } of issues) {
    const key = fieldKey(path)
    if (!errors.has(key)) errors.set(key, [message])
  }
  return Object.fromEntries(errors)
}

const UNLISTED = '沒有這個欄位。'
const UNSTORABLE = '文字裡有不能存的字元。'

// The schema under .optional(), .nullable() and .default(), and under replacement().
export const innerSchema = (schema: z.core.$ZodType): z.core.$ZodType => {
  if (schema instanceof z.ZodPipe) return innerSchema(schema.in)
  return schema instanceof z.ZodOptional ||
    schema instanceof z.ZodNullable ||
    schema instanceof z.ZodDefault ||
    schema instanceof z.ZodLazy
    ? innerSchema(schema.unwrap())
    : schema
}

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

const readingText = <S extends z.ZodType>(schema: S) => {
  const shape: z.core.$ZodShape = schema instanceof z.ZodObject ? schema.shape : {}
  const read = (value: unknown): unknown =>
    typeof value === 'object' && value !== null
      ? Object.fromEntries(
          Object.entries(value).map(([key, text]) => [key, fromText(shape[key], text)]),
        )
      : value
  return z.preprocess(read, schema)
}

type Replacement<T> = {
  [K in keyof T]-?: undefined extends T[K] ? Exclude<T[K], undefined> | null : T[K]
}

// A PUT replaces the whole resource: an optional field it leaves out is cleared (null),
// where Drizzle's set() would skip it (undefined) and keep the old value.
export const replacement = <S extends z.ZodObject>(schema: S) => {
  const keys = Object.keys(schema.shape)
  const isComplete = (body: object): body is Replacement<z.output<S>> =>
    keys.every((key) => Reflect.get(body, key) !== undefined)
  return schema.transform((body) => {
    const complete = Object.fromEntries(keys.map((key) => [key, Reflect.get(body, key) ?? null]))
    if (!isComplete(complete)) throw new Error('A replacement leaves out a field')
    return complete
  })
}

const refusal = (c: Context, issues: readonly Issue[]): Response =>
  problemResponse(c, 400, { title: VALIDATION_TITLE, errors: toFieldErrors(issues) })

export const validate = <Target extends keyof ValidationTargets, S extends z.ZodType>(
  target: Target,
  given: S,
) => {
  const schema = target === 'query' || target === 'param' ? readingText(given) : given
  const validating = validator(
    target,
    async (sent: unknown, c): Promise<z.output<S> | Response> => {
      if (target === 'json' && !isJson(c.req.header('Content-Type'))) return problemResponse(c, 415)
      const read = await schema.safeParseAsync(sent)
      // A query value the contract does not list is ignored, as any server ignores it.
      const missed =
        target === 'json' ? missedIssues(given, sent, []) : missedIssues(undefined, read.data, [])
      if (read.success && missed.length === 0) return read.data
      return refusal(c, [...missed, ...(read.error?.issues ?? [])])
    },
  )
  if (target !== 'json') return validating
  const jsonValidator: typeof validating = async (c, next) => {
    if ((await c.req.text()) !== '') return validating(c, next)
    const result = await schema['~standard'].validate(undefined)
    if (result.issues !== undefined) return problemResponse(c, 400)
    const { value } = result
    if (typeof value === 'object' && value !== null) c.req.addValidatedData('json', value)
    await next()
    return c.res
  }
  return jsonValidator
}

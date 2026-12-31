import { sValidator } from '@hono/standard-validator'
import type { Context, ValidationTargets } from 'hono'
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

export const toFieldErrors = (issues: readonly Issue[]): Record<string, string[]> => {
  const errors: Record<string, string[]> = {}
  for (const issue of issues) {
    const key = fieldKey(issue.path)
    errors[key] = [...(errors[key] ?? []), issue.message]
  }
  return errors
}

// The schema under .optional(), .nullable() and .default().
export const innerSchema = (schema: z.core.$ZodType): z.core.$ZodType =>
  schema instanceof z.ZodOptional ||
  schema instanceof z.ZodNullable ||
  schema instanceof z.ZodDefault
    ? innerSchema(schema.unwrap())
    : schema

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

const refusal = (
  c: Context,
  target: keyof ValidationTargets,
  issues: readonly Issue[] | undefined,
): Response | undefined => {
  if (target === 'json' && !isJson(c.req.header('Content-Type'))) return problemResponse(c, 415)
  if (issues === undefined) return undefined
  return problemResponse(c, 400, { title: VALIDATION_TITLE, errors: toFieldErrors(issues) })
}

export const validate = <Target extends keyof ValidationTargets, S extends z.ZodType>(
  target: Target,
  given: S,
) => {
  const schema = target === 'query' || target === 'param' ? readingText(given) : given
  const validator = sValidator(target, schema, (result, c) =>
    Promise.resolve(refusal(c, target, result.success ? undefined : result.error)),
  )
  if (target !== 'json') return validator
  const jsonValidator: typeof validator = async (c, next) => {
    if ((await c.req.text()) !== '') return validator(c, next)
    const result = await schema['~standard'].validate(undefined)
    if (result.issues !== undefined) return problemResponse(c, 400)
    const { value } = result
    if (typeof value === 'object' && value !== null) c.req.addValidatedData('json', value)
    await next()
    return c.res
  }
  return jsonValidator
}

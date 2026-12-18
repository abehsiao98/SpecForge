import { sValidator } from '@hono/standard-validator'
import type { ValidationTargets } from 'hono'
import { z } from 'zod'
import { problemResponse } from './problem.ts'

// Field messages in the interface language (techstack.md), as the web's own validation writes them.
z.config(z.locales.zhTW())

type Schema = Parameters<typeof sValidator>[1]
type Issue = {
  readonly message: string
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }> | undefined
}

const VALIDATION_TITLE = 'One or more validation errors occurred.'
// The media types Hono's own JSON validator accepts.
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

// A JSON route given no body validates `undefined`: an optional body passes.
export const validate = <Target extends keyof ValidationTargets, S extends Schema>(
  target: Target,
  schema: S,
) => {
  // An async hook makes sValidator declare an async handler, the type jsonValidator below matches.
  const validator = sValidator(target, schema, async (result, c) => {
    if (target === 'json' && !isJson(c.req.header('Content-Type'))) {
      return problemResponse(c, 415)
    }
    if (!result.success) {
      return problemResponse(c, 400, {
        title: VALIDATION_TITLE,
        errors: toFieldErrors(result.error),
      })
    }
    return undefined
  })
  if (target !== 'json') return validator
  const jsonValidator: typeof validator = async (c, next) => {
    // Hono caches the body read here, so the validator's own c.req.json() does not read it again.
    if ((await c.req.text()) !== '') return validator(c, next)
    const result = await schema['~standard'].validate(undefined)
    if (result.issues !== undefined) return problemResponse(c, 400)
    c.req.addValidatedData('json', result.value as object)
    await next()
    return c.res
  }
  return jsonValidator
}

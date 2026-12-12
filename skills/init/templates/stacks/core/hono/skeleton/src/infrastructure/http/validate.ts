import { sValidator } from '@hono/standard-validator'
import type { ValidationTargets } from 'hono'
import { problemResponse } from './problem.ts'

type Schema = Parameters<typeof sValidator>[1]
type Issue = {
  readonly message: string
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }> | undefined
}

// Same title the .NET core gives a request that fails input validation.
const VALIDATION_TITLE = 'One or more validation errors occurred.'
// The media types Hono's own JSON validator accepts.
const JSON_MEDIA_TYPE = /^application\/([\w.-]+\+)?json$/i

const isJson = (contentType: string | undefined): boolean =>
  JSON_MEDIA_TYPE.test((contentType ?? '').split(';')[0]?.trim() ?? '')

// An issue path as the .NET core names the field: `name`, `address.street`, `items[0].name`;
// an issue about the whole input gets the key ''.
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

// The only way a feature route reads request input (lint enforces it under src/features). Invalid
// input → 400 ProblemDetails with `errors` per field; a JSON body sent as another media type → 415.
// A JSON route given no body (or an empty one) validates `undefined`, as the .NET core binds it:
// an optional body passes, a missing required body is a plain 400.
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

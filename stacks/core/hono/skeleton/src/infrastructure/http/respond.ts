import type { Context } from 'hono'
import { z } from 'zod'
import { innerSchema } from './validate.ts'

// What a handler hands over for a response, such as a row as the database returns it:
// a Date where the contract has a time, a null where it has an optional field.
type Answer<T> = T extends string
  ? T | Date
  : T extends readonly (infer Item)[]
    ? readonly Answer<Item>[]
    : T extends object
      ? { readonly [K in keyof T]: Answer<T[K]> | (undefined extends T[K] ? null : never) }
      : T

// Only the fields the schema lists go out (security.md §5): a row carries columns the contract leaves out.
const fit = (schema: z.core.$ZodType, value: unknown): unknown => {
  if (value instanceof Date) return value.toISOString()
  const inner = innerSchema(schema)
  if (Array.isArray(value) && inner instanceof z.ZodArray) {
    return value.map((item: unknown) => fit(inner.element, item))
  }
  if (typeof value !== 'object' || value === null || !(inner instanceof z.ZodObject)) return value
  const fields: Record<string, unknown> = {}
  for (const [key, field] of Object.entries<z.core.$ZodType>(inner.shape)) {
    const item: unknown = Reflect.get(value, key)
    // An optional field without a value is left out, not sent as null.
    if (item === undefined || (item === null && !z.safeParse(field, null).success)) continue
    fields[key] = fit(field, item)
  }
  return fields
}

export const respond = <S extends z.ZodType>(
  c: Context,
  schema: S,
  value: Answer<z.input<S>>,
  status: 200 | 201 = 200,
): Response => c.json(schema.parse(fit(schema, value)), status)

export const noContent = (c: Context): Response => c.body(null, 204)

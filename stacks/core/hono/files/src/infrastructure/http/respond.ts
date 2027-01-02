import { z } from 'zod'
import { innerSchema } from './validate.ts'

// What a handler hands over for a response, such as a row as the database returns it:
// a Date where the contract has a time, a null where it has an optional field.
export type Answer<T> = T extends string
  ? T | Date
  : T extends readonly (infer Item)[]
    ? readonly Answer<Item>[]
    : T extends object
      ? { readonly [K in keyof T]: Answer<T[K]> | (undefined extends T[K] ? null : never) }
      : T

// The value as the contract writes it, with only the fields the schema lists (security.md §5): a row
// carries columns the contract leaves out. Its limits are for what is sent in: a row saved before one
// was made tighter is still read.
export const fit = (schema: z.core.$ZodType, value: unknown): unknown => {
  const inner = innerSchema(schema)
  if (value instanceof Date) {
    if (inner instanceof z.ZodISODate) throw new Error('A date without a time is text: 2026-01-31')
    return value.toISOString()
  }
  if (Array.isArray(value) && inner instanceof z.ZodArray) {
    return value.map((item: unknown) => fit(inner.element, item))
  }
  if (typeof value !== 'object' || value === null || !(inner instanceof z.ZodObject)) return value
  const fields: Record<string, unknown> = {}
  for (const [key, field] of Object.entries<z.core.$ZodType>(inner.shape)) {
    const item: unknown = Reflect.get(value, key)
    if (item === undefined || (item === null && !z.safeParse(field, null).success)) {
      // An optional field without a value is left out, not sent as null.
      if (z.safeParse(field, undefined).success) continue
      throw new Error(`The answer has no value for ${key}, which the contract requires`)
    }
    fields[key] = fit(field, item)
  }
  return fields
}

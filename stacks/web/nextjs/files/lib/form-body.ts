import { refusalText } from '@{{PROJECT_NAME}}/shared/refusal-text'
import { z } from 'zod'

// What the user is told when the contract gives no words of its own.
z.config({ localeError: refusalText })

const isFields = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isBlank = (value: unknown): boolean => typeof value === 'string' && value.trim() === ''

// An input left empty holds '': for a field that may be left out it is not sent, for one that may be
// null it is null, and any other the schema then refuses in the contract's words.
const filled = (schema: unknown, value: unknown): unknown => {
  if (schema instanceof z.ZodOptional || schema instanceof z.ZodDefault) {
    return isBlank(value) ? undefined : filled(schema.unwrap(), value)
  }
  if (schema instanceof z.ZodNullable) {
    return isBlank(value) || value === undefined ? null : filled(schema.unwrap(), value)
  }
  if (schema instanceof z.ZodArray && Array.isArray(value)) {
    return value.map((one: unknown) => filled(schema.element, one))
  }
  if (!(schema instanceof z.ZodObject) || !isFields(value)) return value
  const shape: Readonly<Record<string, unknown>> = schema.shape
  return Object.fromEntries(
    Object.entries(value)
      .map(([name, one]) => [name, filled(shape[name], one)] as const)
      .filter(([, one]) => one !== undefined),
  )
}

// lines[0].name: how both the form and the core name a field.
const pathOf = (path: readonly PropertyKey[]): string =>
  path.reduce<string>((before, part) => {
    if (typeof part === 'number') return `${before}[${part}]`
    return before === '' ? String(part) : `${before}.${String(part)}`
  }, '')

// A field left out is not there at all, which is how the contract's types have it: never undefined.
type Body<T> = T extends readonly (infer Item)[]
  ? readonly Body<Item>[]
  : T extends object
    ? { [Name in keyof T]: Body<Exclude<T[Name], undefined>> }
    : T
const isWhole = (value: unknown): boolean =>
  typeof value !== 'object' ||
  value === null ||
  Object.values(value).every((one) => one !== undefined && isWhole(one))
const isBody = <T>(checked: T): checked is Sent<T> => isWhole(checked)

export type Sent<T> = T & Body<T>

export type Checked<T> =
  | { readonly body: Sent<T>; readonly wrong?: never }
  | { readonly wrong: Readonly<Record<string, string>>; readonly body?: never }

// The form's values as the body the contract asks for, or the first message of each wrong field.
export const bodyOf = <T>(schema: z.ZodType<T>, values: unknown): Checked<T> => {
  const checked = schema.safeParse(filled(schema, values))
  if (!checked.success) {
    const told = checked.error.issues.map(({ path, message }) => [pathOf(path), message] as const)
    return { wrong: Object.fromEntries(told.toReversed()) }
  }
  if (isBody(checked.data)) return { body: checked.data }
  throw new Error('The schema added an undefined field')
}

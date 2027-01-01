// The contract rules that read more than one node, which redocly.yaml's configurable rules cannot:
// redocly.yaml loads this file as a plugin.

import { dirname, resolve as resolvePath } from 'node:path'

type Node = { readonly [key: string]: unknown }

// A node, and the file it is in: a $ref inside it is relative to that file. A node reached through
// a $ref also has its pointer in that file.
type Found = { readonly node: unknown; readonly from: string; readonly pointer?: string }

export type Resolve = (node: unknown, from: string) => Found

type Location = {
  readonly source: { readonly absoluteRef: string }
  readonly pointer: string
  readonly child: (path: readonly string[]) => Location
}

type Context = {
  readonly location: Location
  readonly resolve: (node: unknown, from: string) => { readonly node: unknown; readonly location?: Location }
  readonly report: (problem: { readonly message: string; readonly location: Location }) => void
}

// Beside the root file. Every list takes its Limit and Offset, so a page's default and maximum are
// written once.
const SHARED_PARAMETERS = 'components/parameters.yaml'

// The formats each core checks in full, for text that an array in a request holds.
const ITEM_FORMATS: readonly unknown[] = ['uuid', 'date', 'date-time']

const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null && !Array.isArray(value)

const isRef = (value: unknown): boolean => isNode(value) && typeof value.$ref === 'string'

const childOf = (found: Found, keys: readonly string[], resolve: Resolve): Found =>
  keys.reduce<Found>((at, key) => (isNode(at.node) ? resolve(at.node[key], at.from) : { node: undefined, from: at.from }), found)

const resolverOf =
  (ctx: Context): Resolve =>
  (node, from) => {
    const found = ctx.resolve(node, from)
    return isRef(node) && found.location
      ? { node: found.node, from: found.location.source.absoluteRef, pointer: found.location.pointer }
      : { node: found.node, from }
  }

// An integer parameter's schema with this minimum, a maximum, and a default between them.
const isBounded = (schema: unknown, minimum: number): boolean =>
  isNode(schema) &&
  schema.type === 'integer' &&
  schema.minimum === minimum &&
  typeof schema.maximum === 'number' &&
  typeof schema.default === 'number' &&
  Number.isInteger(schema.default) &&
  minimum <= schema.default &&
  schema.default <= schema.maximum

// The page's items, when the schema is exactly { items: an array, total: an integer }, both required.
const itemsOfPage = (schema: Found, resolve: Resolve): Node | undefined => {
  const page = schema.node
  const properties = childOf(schema, ['properties'], resolve)
  if (!isNode(page) || page.type !== 'object' || !isNode(properties.node) || !Array.isArray(page.required)) return undefined
  const items = childOf(properties, ['items'], resolve).node
  const total = childOf(properties, ['total'], resolve).node
  return Object.keys(properties.node).toSorted().join() === 'items,total' &&
    page.required.includes('items') &&
    page.required.includes('total') &&
    isNode(items) &&
    items.type === 'array' &&
    isNode(total) &&
    total.type === 'integer'
    ? items
    : undefined
}

// techstack.md's paging: a GET with a `limit` or `offset` query parameter is a list. It takes both
// as the shared Limit and Offset, and answers 200 with exactly { items, total }, items holding at
// most the Limit's maximum. Any other GET does not answer a bare array.
export const pagingProblems = (pathItem: Node, from: string, resolve: Resolve, shared: string): readonly string[] => {
  const get = resolve(pathItem.get, from)
  if (!isNode(get.node)) return []
  const query = new Map<unknown, Found>()
  for (const owner of [{ node: pathItem, from }, get]) {
    const entries = isNode(owner.node) && Array.isArray(owner.node.parameters) ? owner.node.parameters : []
    for (const entry of entries) {
      const parameter = resolve(entry, owner.from)
      if (isNode(parameter.node) && parameter.node.in === 'query') query.set(parameter.node.name, parameter)
    }
  }
  const answer = childOf(get, ['responses', '200', 'content', 'application/json', 'schema'], resolve)
  const limit = query.get('limit')
  const offset = query.get('offset')
  if (limit === undefined && offset === undefined) {
    return isNode(answer.node) && answer.node.type === 'array'
      ? ['A GET that answers many rows is a list: it takes the shared Limit and Offset and answers { items, total }.']
      : []
  }
  const isShared = (parameter: Found | undefined, name: string): parameter is Found =>
    parameter !== undefined && parameter.from === shared && parameter.pointer === `#/${name}`
  const limitSchema = isShared(limit, 'Limit') ? childOf(limit, ['schema'], resolve).node : undefined
  const offsetSchema = isShared(offset, 'Offset') ? childOf(offset, ['schema'], resolve).node : undefined
  const items = itemsOfPage(answer, resolve)
  return [
    ...(isShared(limit, 'Limit') ? [] : [`A list takes limit as the shared parameter: $ref to ${SHARED_PARAMETERS}#/Limit.`]),
    ...(isShared(offset, 'Offset') ? [] : [`A list takes offset as the shared parameter: $ref to ${SHARED_PARAMETERS}#/Offset.`]),
    ...(limitSchema === undefined || isBounded(limitSchema, 1)
      ? []
      : ['The shared Limit is an integer with minimum 1, a maximum, and a default between them.']),
    ...(offsetSchema === undefined || isBounded(offsetSchema, 0)
      ? []
      : ['The shared Offset is an integer with minimum 0, a maximum, and a default between them.']),
    ...(items === undefined ? ['A list answers 200 with exactly items (an array) and total (an integer), both required.'] : []),
    ...(items === undefined || !isNode(limitSchema) || items.maxItems === limitSchema.maximum
      ? []
      : [`A page's items have maxItems ${String(limitSchema.maximum)}, the shared Limit's maximum.`]),
  ]
}

const isItem = (item: unknown): boolean =>
  isNode(item) && (item.type === 'object' || Array.isArray(item.enum) || (item.type === 'string' && ITEM_FORMATS.includes(item.format)))

// What a request may hold: objects that list their fields, and arrays of objects, enum values, or
// uuid, date or date-time text, never of null. Each core checks these in full, but not every core
// checks each item of other arrays, or the values of a map. Responses are the server's own output.
export const requestProblems = (schema: Found, resolve: Resolve): readonly string[] => {
  const problems: string[] = []
  const seen = new Set<unknown>()
  const walk = (at: Found, path: string): void => {
    const found = resolve(at.node, at.from)
    const node = found.node
    if (!isNode(node) || seen.has(node)) return
    seen.add(node)
    const name = path === '' ? 'The request body' : path
    const isObject = node.type === 'object' || isNode(node.additionalProperties) || node.additionalProperties === true
    const isComposed = ['allOf', 'oneOf', 'anyOf'].some((key) => Array.isArray(node[key]))
    if (isObject && !isNode(node.properties) && !isComposed) {
      problems.push(
        `${name}: an object in a request lists its fields, since not every core checks the values of a map or of a free-form object; put the entries in an array of objects.`,
      )
    }
    if (Array.isArray(node.oneOf) || Array.isArray(node.anyOf)) {
      problems.push(`${name}: a request has no oneOf or anyOf, since the cores choose among them differently; write one object with optional fields, or an operation for each.`)
    }
    if (node.type === 'array') {
      const item = resolve(node.items, found.from).node
      if (!isItem(item)) {
        problems.push(
          `${name}: an array in a request holds objects, enum values, or uuid, date or date-time text, since not every core checks the length, pattern or bounds of each item; put the value in an object.`,
        )
      }
      if (isNode(item) && item.nullable === true) problems.push(`${name}: an array in a request holds no null.`)
    }
    for (const [key, property] of Object.entries(isNode(node.properties) ? node.properties : {})) {
      walk({ node: property, from: found.from }, path === '' ? key : `${path}.${key}`)
    }
    if (isNode(node.additionalProperties)) walk({ node: node.additionalProperties, from: found.from }, `${path}.*`)
    if (node.items !== undefined) walk({ node: node.items, from: found.from }, `${path}[]`)
    for (const key of ['allOf', 'oneOf', 'anyOf']) {
      const parts = node[key]
      for (const part of Array.isArray(parts) ? parts : []) walk({ node: part, from: found.from }, path)
    }
  }
  walk(schema, '')
  return problems
}

// One letter for each part of a pattern: F is free text (\S, a class with it, or a class of all but a few),
// c any other character or class. Anchors, groups, | and quantifiers stay.
const partsOf = (pattern: string): string =>
  pattern.replace(/\[(\^?)((?:\\.|[^\]\\])*)\]|\\(.)/g, (_, not: string | undefined, within: string | undefined, escaped: string | undefined) =>
    escaped === 'S' || not === '^' || within?.includes('\\S') === true ? 'F' : 'c',
  )

const UNBOUNDED = /[*+U]|\{[0-9]+,\}/

// Groups from the inside out, each then read as one part, with U after it when what it holds has no end.
const groupsOf = (parts: string): { readonly flat: string; readonly isNested: boolean } => {
  const [group, inner = ''] = /\((?:\?(?::|<?[=!]))?([^()]*)\)/.exec(parts) ?? []
  if (group === undefined) return { flat: parts, isNested: false }
  const at = parts.indexOf(group)
  const after = parts.slice(at + group.length)
  const isUnbounded = UNBOUNDED.test(inner)
  const rest = groupsOf(parts.slice(0, at) + (inner.includes('F') ? 'F' : 'c') + (isUnbounded ? 'U' : '') + after)
  return { flat: rest.flat, isNested: rest.isNested || (isUnbounded && /^[*+{]/.test(after)) }
}

// What JavaScript and .NET read alike, and what a pattern is not for.
export const patternProblems = (pattern: string): readonly string[] => {
  const parts = partsOf(pattern)
  const { flat, isNested } = groupsOf(parts)
  return [
    ...(parts.startsWith('^') && parts.endsWith('$') && !flat.includes('|')
      ? []
      : ['A pattern starts with ^ and ends with $, with any | inside ( ): without them one core looks for it anywhere in the text, the other holds the whole text to it.']),
    ...(parts.includes('.') ? ['A pattern has no bare . : the cores differ on the line breaks it takes. Write [^\\r\\n].'] : []),
    ...(/\\[dDwWbBpP]/.test(pattern.replaceAll('\\\\', ''))
      ? ['A pattern has no \\d, \\w, \\b or \\p: the cores take different letters and digits for them. Write [0-9] or [A-Za-z0-9_].']
      : []),
    ...(/FU?\{/.test(flat) ? ['A pattern does not count the characters of free text, since it counts an emoji as 2: write minLength and maxLength.'] : []),
    ...(isNested ? ['A pattern does not repeat a group that itself repeats without end, such as ([a-z]+)*: a short text could take it minutes.'] : []),
  ]
}

// The limits a message may be written for; required and type are for a value left out, and one of another kind.
const LIMITS = ['minLength', 'maxLength', 'pattern', 'minimum', 'maximum', 'minItems', 'maxItems']

export const messageProblems = (schema: Node): readonly string[] => {
  const messages = schema['x-messages']
  if (messages === undefined) return []
  if (!isNode(messages)) return ['x-messages is a map from a limit to what the user is told.']
  const { type } = schema
  return [
    ...(type === undefined || type === 'object' ? ['x-messages goes on a text, number, boolean, list or enum, beside its type. A field that is a $ref takes the messages written on the schema it refers to.'] : []),
    ...Object.entries(messages).flatMap(([limit, message]) => [
      ...(['required', 'type'].includes(limit) || (LIMITS.includes(limit) && schema[limit] !== undefined)
        ? []
        : [`x-messages has ${limit}, which is not a limit this field has: write required, type, or one of its ${LIMITS.join(', ')}.`]),
      ...(['minItems', 'maxItems'].includes(limit) && schema.minItems === schema.maxItems
        ? ['A list whose minItems and maxItems are the same takes no message for them: write the fixed number as fields.']
        : []),
      ...(typeof message === 'string' && message.trim() !== '' ? [] : [`x-messages has no text for ${limit}.`]),
    ]),
  ]
}

const paging = () => {
  let shared = ''
  return {
    Root: {
      enter: (_root: Node, ctx: Context): void => {
        shared = resolvePath(dirname(ctx.location.source.absoluteRef), SHARED_PARAMETERS)
      },
    },
    PathItem: {
      enter: (pathItem: Node, ctx: Context): void => {
        for (const message of pagingProblems(pathItem, ctx.location.source.absoluteRef, resolverOf(ctx), shared)) {
          ctx.report({ message, location: ctx.location.child(['get']) })
        }
      },
    },
  }
}

const requestBodies = () => ({
  RequestBody: {
    enter: (body: Node, ctx: Context): void => {
      const resolve = resolverOf(ctx)
      for (const [media, entry] of Object.entries(isNode(body.content) ? body.content : {})) {
        const schema = childOf({ node: entry, from: ctx.location.source.absoluteRef }, ['schema'], resolve)
        for (const message of requestProblems(schema, resolve)) {
          ctx.report({ message, location: ctx.location.child(['content', media, 'schema']) })
        }
      }
    },
  },
})

const schemaRule = (problemsOf: (schema: Node) => readonly string[], key: string) => () => ({
  Schema: {
    enter: (schema: Node, ctx: Context): void => {
      for (const message of problemsOf(schema)) ctx.report({ message, location: ctx.location.child([key]) })
    },
  },
})

const patterns = schemaRule((schema) => (typeof schema.pattern === 'string' ? patternProblems(schema.pattern) : []), 'pattern')

const messages = schemaRule(messageProblems, 'x-messages')

// An operation anyone may call says so itself; any other needs a login, and may be answered 401.
export const loginProblems = (operation: Node): readonly string[] =>
  (Array.isArray(operation.security) && operation.security.length === 0) || (isNode(operation.responses) && operation.responses['401'] !== undefined)
    ? []
    : ['An operation needs a login unless it has security: []. Write that when anyone may call it; otherwise list its 401 response.']

const login = () => ({
  Operation: {
    enter: (operation: Node, ctx: Context): void => {
      for (const message of loginProblems(operation)) ctx.report({ message, location: ctx.location })
    },
  },
})

export default () => ({ id: 'contract', rules: { oas3: { paging, 'request-bodies': requestBodies, patterns, messages, login } } })

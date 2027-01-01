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
  // Where the node's own name is written, not what it holds.
  readonly key: () => Location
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
// most the Limit's maximum. Any other GET answers neither that nor a bare array; an order with its own
// items beside its other fields is one thing, not a list.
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
    const fields = childOf(answer, ['properties'], resolve).node
    const isPage = isNode(fields) && Object.keys(fields).toSorted().join() === 'items,total'
    return isPage || (isNode(answer.node) && answer.node.type === 'array')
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

// What an array in a request holds: objects, enum values, or uuid, date or date-time text. Each core checks
// these in full, but not every core checks each item of other arrays. Responses are the server's own output.
export const requestProblems = (schema: Found, resolve: Resolve, whole = 'The request body'): readonly string[] => {
  const problems: string[] = []
  const seen = new Set<unknown>()
  const walk = (at: Found, path: string): void => {
    const { node, from } = resolve(at.node, at.from)
    if (!isNode(node) || seen.has(node)) return
    seen.add(node)
    if (node.type === 'array' && !isItem(resolve(node.items, from).node)) {
      problems.push(
        `${path === '' ? whole : path}: an array in a request holds objects, enum values, or uuid, date or date-time text, since not every core checks the length, pattern or bounds of each item; put the value in an object.`,
      )
    }
    for (const [key, property] of Object.entries(isNode(node.properties) ? node.properties : {})) {
      walk({ node: property, from }, path === '' ? key : `${path}.${key}`)
    }
    if (node.items !== undefined) walk({ node: node.items, from }, `${path}[]`)
    for (const part of Array.isArray(node.allOf) ? node.allOf : []) walk({ node: part, from }, path)
  }
  walk(schema, '')
  return problems
}

// What both cores check and answer alike. Anything else OpenAPI has is checked by one of them, or by neither.
const ABOUT = ['description', 'example', 'nullable', 'x-messages']
const KEYWORDS: Readonly<Record<string, readonly string[]>> = {
  string: ['format', 'minLength', 'maxLength', 'pattern'],
  integer: ['format', 'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'default'],
  number: ['format', 'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'default'],
  boolean: ['default'],
  array: ['items', 'minItems', 'maxItems'],
  object: ['properties', 'required', 'additionalProperties'],
}
// One core holds an enum, or text of a format, to a length or a pattern too; the other does not.
const TEXTS: Readonly<Record<string, readonly string[]>> = { enum: ['enum', 'default'], format: ['format'] }
const textOf = ({ enum: values, format }: Node): string => (values !== undefined ? 'enum' : format !== undefined && format !== 'password' ? 'format' : 'string')
const FORMATS: Readonly<Record<string, readonly unknown[]>> = {
  string: ['uuid', 'date', 'date-time', 'password'],
  integer: ['int32', 'int64'],
  number: ['double'],
}
const INSTEAD: Readonly<Record<string, string>> = {
  allOf: 'write all the fields in one object; allOf is only for a $ref that may be null',
  oneOf: 'write one object with optional fields, or an operation for each',
  anyOf: 'write one object with optional fields, or an operation for each',
  readOnly: 'write one schema for the request and another for the response',
  writeOnly: 'write one schema for the request and another for the response',
}

// A problem, and the path of the keyword to report it at.
type Problem = { readonly at: readonly string[]; readonly message: string }

// A value a default fills in, also through a $ref that may be null, or in a list.
const hasDefault = (node: unknown, follow: (node: unknown) => unknown): boolean => {
  const schema = follow(node)
  if (!isNode(schema)) return false
  const [part] = Array.isArray(schema.allOf) ? schema.allOf : []
  return [schema, follow(part), follow(schema.items)].some((found) => isNode(found) && found.default !== undefined)
}

const isTaken = (value: unknown, { type, enum: values, minimum, maximum, exclusiveMinimum, exclusiveMaximum }: Node): boolean => {
  if (Array.isArray(values)) return values.includes(value)
  if (type === 'boolean') return typeof value === 'boolean'
  return (
    typeof value === 'number' &&
    (type !== 'integer' || Number.isInteger(value)) &&
    (typeof minimum !== 'number' || (exclusiveMinimum === true ? value > minimum : value >= minimum)) &&
    (typeof maximum !== 'number' || (exclusiveMaximum === true ? value < maximum : value <= maximum))
  )
}

// follow: the schema a node is, or the one its $ref leads to.
export const schemaProblems = (schema: Node, follow: (node: unknown) => unknown): readonly Problem[] => {
  const { type } = schema
  const composed = ['allOf', 'oneOf', 'anyOf'].filter((key) => schema[key] !== undefined)
  if (type === undefined && composed.length > 0) {
    const { allOf } = schema
    const isNullableRef = composed.join() === 'allOf' && schema.nullable === true && Array.isArray(allOf) && allOf.length === 1 && isRef(allOf[0])
    return [
      ...(isNullableRef ? [] : composed.map((key) => ({ at: [key], message: `No ${key}: ${INSTEAD[key]}.` }))),
      ...Object.keys(schema)
        .filter((key) => !['nullable', 'description', ...composed].includes(key))
        .map((key) => ({ at: [key], message: `A $ref that may be null has no ${key} beside it: write it on the schema it refers to.` })),
    ]
  }
  const keywords = typeof type === 'string' ? (type === 'string' ? TEXTS[textOf(schema)] : undefined) ?? KEYWORDS[type] : undefined
  if (typeof type !== 'string' || keywords === undefined) {
    return [{ at: [], message: `A schema has a type: ${Object.keys(KEYWORDS).join(', ')}. A $ref that may be null is nullable: true and allOf with that one $ref.` }]
  }
  const formats = FORMATS[type]
  const item = follow(schema.items)
  const properties = isNode(schema.properties) ? schema.properties : undefined
  return [
    ...Object.keys(schema)
      .filter((key) => !['type', ...ABOUT, ...keywords].includes(key))
      .map((key) => ({ at: [key], message: `The cores do not both hold a value of type ${type} to ${key}: ${INSTEAD[key] ?? `write only ${keywords.join(', ')}`}.` })),
    ...(schema.format === undefined || formats === undefined || formats.includes(schema.format)
      ? []
      : [{ at: ['format'], message: `A value of type ${type} has format ${formats.join(', ')}. Write any other form of text, such as an email, as a pattern.` }]),
    ...(type === 'object' && (properties === undefined || schema.additionalProperties !== false)
      ? [{ at: schema.additionalProperties === undefined ? [] : ['additionalProperties'], message: 'An object lists all its fields, with additionalProperties: false. Write a map as an array of objects.' }]
      : []),
    ...Object.entries(properties ?? {}).flatMap(([name, property]) => {
      return hasDefault(property, follow)
        ? [{ at: ['properties', name], message: 'Only a parameter has a default: in a body one core fills it in, and the other does not.' }]
        : []
    }),
    ...(schema.default === undefined || isTaken(schema.default, schema) ? [] : [{ at: ['default'], message: 'The default is not a value the schema takes.' }]),
    // One core takes null for it, and the other only what the enum lists.
    ...(schema.enum !== undefined && schema.nullable === true
      ? [{ at: ['nullable'], message: 'An enum that may be null is a $ref to it: nullable: true and allOf with that one $ref.' }]
      : []),
    ...(isNode(item) && item.nullable === true ? [{ at: ['items'], message: 'An array holds no null.' }] : []),
  ]
}

const MEDIA = ['application/json', 'application/problem+json']

// The cores read a path by its parts. {id}:cancel and {order-id} they read each in its own way.
export const pathProblems = (path: string): readonly string[] =>
  path.split('/').slice(1).every((part) => /^(\{[A-Za-z]\w*\}|[A-Za-z0-9._~-]+)$/.test(part))
    ? []
    : ['Each part of a path is a fixed name such as orders, or one parameter such as {orderId}.']

// A PUT sends the version it read, so that of two people who change the same row the later one is told,
// and does not undo what the first one saved. One that needs none says why.
const versionProblems = (operation: Node, sent: Found, resolve: Resolve): readonly string[] => {
  const reason = operation['x-no-version']
  if (reason !== undefined) return typeof reason === 'string' && reason.trim() !== '' ? [] : ['x-no-version says why two people who change it at the same time lose nothing.']
  const version = childOf(sent, ['properties', 'version'], resolve).node
  const isSent = isNode(sent.node) && Array.isArray(sent.node.required) && sent.node.required.includes('version') && isNode(version) && version.type === 'integer' && version.nullable !== true
  return [
    ...(isSent ? [] : ['A PUT sends version, a required integer: without it the later of two people undoes what the first one saved. Where that cannot happen, write x-no-version with the reason on the operation.']),
    ...(isNode(operation.responses) && operation.responses['409'] !== undefined ? [] : ['A PUT lists its 409: the version it was sent is no longer the newest.']),
  ]
}

// An operation's request and answers as both cores read and write them: path and query parameters, a JSON
// body, and one success. Each core finds the operation, and .NET its tests, by these.
export const operationProblems = (operation: Node, from: string, resolve: Resolve, method = 'post', shared: readonly unknown[] = []): readonly string[] => {
  const at: Found = { node: operation, from }
  const contentOf = (found: Found): readonly string[] => {
    const content = childOf(found, ['content'], resolve).node
    return isNode(content) ? Object.keys(content) : []
  }
  const responses = isNode(operation.responses) ? operation.responses : {}
  const requestBody = childOf(at, ['requestBody'], resolve)
  const body = contentOf(requestBody)
  const schemaSent = childOf(requestBody, ['content', 'application/json', 'schema'], resolve)
  const sent = schemaSent.node
  const answers = Object.keys(responses).flatMap((status) => contentOf(childOf(at, ['responses', status], resolve)))
  return [
    ...(typeof operation.operationId === 'string' && /^[a-z][A-Za-z0-9]*$/.test(operation.operationId)
      ? []
      : ['An operation has an operationId such as createItem: the cores name its schemas and its code by that.']),
    ...(Object.keys(responses).filter((status) => status.startsWith('2')).length === 1 ? [] : ['An operation has one success: a single 2xx response.']),
    ...(requestBody.node === undefined || (isNode(requestBody.node) && requestBody.node.required === true) ? [] : ['A request body is required: true: the cores refuse a request without it.']),
    ...(requestBody.node !== undefined && ['get', 'delete'].includes(method) ? ['A GET or a DELETE has no body: put the values in the path or the query.'] : []),
    ...(isNode(sent) && sent.nullable === true ? ['A request body is never null.'] : []),
    ...(method === 'put' ? versionProblems(operation, schemaSent, resolve) : []),
    ...(body.every((media) => media === 'application/json') ? [] : ['A request body is application/json: the cores have nothing yet that reads another kind, such as a file.']),
    ...(answers.every((media) => MEDIA.includes(media)) ? [] : ['A response is application/json, or application/problem+json for a refusal: the cores have nothing yet that sends another kind, such as a file.']),
    ...[...shared, ...(Array.isArray(operation.parameters) ? operation.parameters : [])].flatMap((entry) => {
      const parameter = resolve(entry, from)
      if (!isNode(parameter.node)) return []
      const name = String(parameter.node.name)
      const schema = childOf(parameter, ['schema'], resolve)
      return [
        ...(['path', 'query'].includes(String(parameter.node.in)) ? [] : [`${name}: a parameter is in the path or the query. The cores themselves read the login's header.`]),
        ...(isNode(schema.node) && (schema.node.type === 'object' || schema.node.nullable === true || Array.isArray(schema.node.allOf))
          ? [`${name}: a parameter is a text, number, boolean or enum, or an array of them, and never null.`]
          : []),
        ...requestProblems(schema, resolve, name),
      ]
    }),
  ]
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

// What openapi-ts names an operation's own types and schemas.
const OWN = ['Data', 'Body', 'Path', 'Query', 'Headers', 'Response', 'Responses', 'Error', 'Errors']

// The operations a schema of this name would take the place of: the cores would hold their requests to it.
export const nameProblems = (name: string, operationIds: readonly string[]): readonly string[] =>
  operationIds
    .filter((id) => OWN.some((part) => `${id}${part}`.toLowerCase() === name.toLowerCase()))
    .map((id) => `${name} is what the generated code calls a part of ${id}: give the schema another name, such as one that says what it holds.`)

const names = () => {
  const ids: string[] = []
  const schemas = new Map<string, Location>()
  return {
    Operation: {
      enter: (operation: Node): void => {
        if (typeof operation.operationId === 'string') ids.push(operation.operationId)
      },
    },
    Schema: {
      enter: (_schema: Node, ctx: Context): void => {
        // In a file of schemas, or in the contract's own components.
        const name = /^#\/(?:components\/schemas\/)?(\w+)$/.exec(ctx.location.pointer)?.[1]
        if (name !== undefined) schemas.set(name, ctx.location)
      },
    },
    Root: {
      leave: (_root: Node, ctx: Context): void => {
        for (const [name, location] of schemas) {
          for (const message of nameProblems(name, ids)) ctx.report({ message, location: location.key() })
        }
      },
    },
  }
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

const schemas = () => ({
  Schema: {
    enter: (schema: Node, ctx: Context): void => {
      const { absoluteRef } = ctx.location.source
      // The one map: which field is wrong is known only when it happens. Both cores write it themselves.
      if (ctx.location.pointer.endsWith('/ProblemDetails/properties/errors')) return
      for (const { at, message } of schemaProblems(schema, (node) => resolverOf(ctx)(node, absoluteRef).node)) {
        ctx.report({ message, location: ctx.location.child(at).key() })
      }
    },
  },
})

const operations = () => ({
  Paths: {
    enter: (paths: Node, ctx: Context): void => {
      for (const path of Object.keys(paths)) {
        for (const message of pathProblems(path)) ctx.report({ message, location: ctx.location.child([path]).key() })
      }
    },
  },
  PathItem: {
    enter: (pathItem: Node, ctx: Context): void => {
      const { absoluteRef } = ctx.location.source
      const shared = Array.isArray(pathItem.parameters) ? pathItem.parameters : []
      for (const method of ['get', 'post', 'put', 'delete']) {
        const operation = resolverOf(ctx)(pathItem[method], absoluteRef)
        if (!isNode(operation.node)) continue
        for (const message of operationProblems(operation.node, operation.from, resolverOf(ctx), method, shared)) {
          ctx.report({ message, location: ctx.location.child([method, 'operationId']) })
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

export default () => ({ id: 'contract', rules: { oas3: { paging, 'request-bodies': requestBodies, schemas, operations, patterns, messages, names, login } } })

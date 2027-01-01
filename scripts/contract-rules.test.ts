import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loginProblems, messageProblems, nameProblems, operationProblems, pagingProblems, pathProblems, patternProblems, requestProblems, type Resolve, schemaProblems } from '../stacks/shared/contract/skeleton/tools/contract-rules.ts'

const SHARED = 'components/parameters.yaml'
const GROUP = 'groups/items.yaml'
const SCHEMAS = 'components/schemas/items.yaml'
const LIMIT = { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } }
const OFFSET = { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0, maximum: 2147483647, default: 0 } }
const PAGE = {
  type: 'object',
  required: ['items', 'total'],
  properties: { items: { type: 'array', maxItems: 100, items: {} }, total: { type: 'integer' } },
}
const SHARED_FILES: Readonly<Record<string, unknown>> = { [`${SHARED}#/Limit`]: LIMIT, [`${SHARED}#/Offset`]: OFFSET }
const TAKES_SHARED = [{ $ref: `${SHARED}#/Limit` }, { $ref: `${SHARED}#/Offset` }]

// As Redocly's resolve: a $ref ("file#pointer", no file for the same file) leads to the node, and
// to the file and pointer it ends at.
const resolverOf = (files: Readonly<Record<string, unknown>>): Resolve => {
  const resolve: Resolve = (node, from) => {
    const ref = (node as { $ref?: unknown } | null | undefined)?.$ref
    if (typeof ref !== 'string') return { node, from }
    const [file = '', pointer = ''] = ref.split('#')
    const target = file === '' ? from : file
    const found = resolve(files[`${target}#${pointer}`], target)
    return found.pointer === undefined ? { ...found, pointer: `#${pointer}` } : found
  }
  return resolve
}

const listOf = (schema: unknown, parameters: readonly unknown[] = TAKES_SHARED) => ({
  get: { parameters, responses: { '200': { content: { 'application/json': { schema } } } } },
})

const pagingOf = (pathItem: Record<string, unknown>, files = SHARED_FILES): readonly string[] =>
  pagingProblems(pathItem, GROUP, resolverOf(files), SHARED)

const fieldsOf = (problems: readonly string[]): readonly string[] => problems.map((problem) => problem.split(':')[0] ?? '')

test('a list that takes the shared Limit and Offset and answers a page passes', () => {
  assert.deepEqual(pagingOf(listOf(PAGE)), [])
})

test('a GET without limit or offset is not a list, and answers no bare array', () => {
  assert.deepEqual(pagingOf(listOf({ type: 'object' }, [])), [])
  assert.deepEqual(pagingOf({ post: {} }), [])
  assert.deepEqual(pagingOf(listOf({ type: 'array', items: {} }, [])), [
    'A GET that answers many rows is a list: it takes the shared Limit and Offset and answers { items, total }.',
  ])
})

test('a page is a list even when it takes no limit; an order with its own items is not', () => {
  assert.equal(pagingOf(listOf(PAGE, [])).length, 1)
  assert.deepEqual(pagingOf(listOf({ ...PAGE, properties: { ...PAGE.properties, id: { type: 'string' } } }, [])), [])
})

test('a list names each part it gets wrong', () => {
  const page = { ...PAGE, properties: { data: { type: 'array' }, total: { type: 'integer' } } }
  assert.deepEqual(pagingOf(listOf(page, [LIMIT])), [
    'A list takes limit as the shared parameter: $ref to components/parameters.yaml#/Limit.',
    'A list takes offset as the shared parameter: $ref to components/parameters.yaml#/Offset.',
    'A list answers 200 with exactly items (an array) and total (an integer), both required.',
  ])
})

test('a limit from another entry or another file is not the shared one', () => {
  const files = { ...SHARED_FILES, [`${SHARED}#/PageSize`]: LIMIT, 'components/other.yaml#/Limit': LIMIT }
  for (const ref of [`${SHARED}#/PageSize`, 'components/other.yaml#/Limit']) {
    assert.deepEqual(pagingOf(listOf(PAGE, [{ $ref: ref }, TAKES_SHARED[1]]), files), [
      'A list takes limit as the shared parameter: $ref to components/parameters.yaml#/Limit.',
    ])
  }
})

test('the shared Limit and Offset each have a default between their bounds', () => {
  const files = {
    [`${SHARED}#/Limit`]: { ...LIMIT, schema: { ...LIMIT.schema, default: 101 } },
    [`${SHARED}#/Offset`]: { ...OFFSET, schema: { type: 'integer', minimum: 0, maximum: 2147483647 } },
  }
  assert.deepEqual(pagingOf(listOf(PAGE), files), [
    'The shared Limit is an integer with minimum 1, a maximum, and a default between them.',
    'The shared Offset is an integer with minimum 0, a maximum, and a default between them.',
  ])
})

test("a page's items hold at most the shared Limit's maximum", () => {
  const files = { ...SHARED_FILES, [`${SHARED}#/Limit`]: { ...LIMIT, schema: { ...LIMIT.schema, maximum: 50 } } }
  assert.deepEqual(pagingOf(listOf(PAGE), files), ["A page's items have maxItems 50, the shared Limit's maximum."])
})

test('the answer needs items and total required, and nothing beside them', () => {
  const problem = ['A list answers 200 with exactly items (an array) and total (an integer), both required.']
  assert.deepEqual(pagingOf(listOf({ ...PAGE, required: ['items'] })), problem)
  const extra = { ...PAGE, properties: { ...PAGE.properties, next: { type: 'string' } } }
  assert.deepEqual(pagingOf(listOf(extra)), problem)
})

test('path-level parameters count, and $refs are followed from the file they are in', () => {
  const files = {
    ...SHARED_FILES,
    [`${GROUP}#/Page`]: { $ref: `${SCHEMAS}#/Page` },
    [`${SCHEMAS}#/Page`]: { ...PAGE, properties: { items: { $ref: '#/Items' }, total: PAGE.properties.total } },
    [`${SCHEMAS}#/Items`]: { type: 'array', maxItems: 100 },
  }
  const pathItem = { parameters: [TAKES_SHARED[1]], ...listOf({ $ref: '#/Page' }, [TAKES_SHARED[0]]) }
  assert.deepEqual(pagingOf(pathItem, files), [])
})

test('an array in a request holds objects, enum values, or uuid, date or date-time text', () => {
  const files = { [`${SCHEMAS}#/Status`]: { type: 'string', enum: ['active', 'archived'] } }
  const body = {
    type: 'object',
    properties: {
      lines: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' } } } },
      statuses: { type: 'array', items: { $ref: '#/Status' } },
      ids: { type: 'array', items: { type: 'string', format: 'uuid' } },
      days: { type: 'array', items: { type: 'string', format: 'date' } },
      times: { type: 'array', items: { type: 'string', format: 'date-time' } },
    },
  }
  assert.deepEqual(requestProblems({ node: body, from: SCHEMAS }, resolverOf(files)), [])
})

test('an array in a request holds no other text and no numbers, however deep', () => {
  const text = { type: 'string', minLength: 1, maxLength: 64 }
  const body = {
    type: 'object',
    properties: {
      tags: { type: 'array', items: text },
      lines: {
        type: 'array',
        items: { type: 'object', properties: { counts: { type: 'array', items: { type: 'integer' } } } },
      },
    },
  }
  const problems = requestProblems({ node: body, from: SCHEMAS }, resolverOf({}))
  assert.deepEqual(fieldsOf(problems), ['tags', 'lines[].counts'])
})

// The keywords named, each where it is reported.
const schemaOf = (schema: Record<string, unknown>, files = {}): readonly string[] =>
  schemaProblems(schema, (node) => resolverOf(files)(node, SCHEMAS).node).map(({ at }) => at.join('.'))

test('a schema is what both cores check alike', () => {
  const text = { type: 'string', minLength: 1, maxLength: 64, pattern: '^[a-z]+$' }
  for (const schema of [
    text,
    { ...text, description: 'a', example: 'b', nullable: true, 'x-messages': { required: 'c' } },
    { type: 'string', enum: ['a', 'b'], default: 'a' },
    ...['uuid', 'date', 'date-time'].map((format) => ({ type: 'string', format })),
    { ...text, format: 'password' },
    { type: 'integer', minimum: 1, maximum: 9, default: 9 },
    { type: 'boolean', default: false },
    { type: 'integer', format: 'int64', minimum: 0, maximum: 9 },
    { type: 'number', format: 'double', minimum: 0, exclusiveMinimum: true, maximum: 9 },
    { type: 'boolean', nullable: true },
    { type: 'array', minItems: 1, maxItems: 9, items: text },
    { type: 'object', additionalProperties: false, required: ['a'], properties: { a: text } },
    { nullable: true, description: 'a', allOf: [{ $ref: '#/Status' }] },
  ]) {
    assert.deepEqual(schemaOf(schema), [], JSON.stringify(schema))
  }
})

test('a schema one core reads in its own way, or neither checks, is named', () => {
  const ref = { $ref: '#/Status' }
  for (const [schema, ...at] of [
    [{ enum: ['a'] }, ''],
    [{ nullable: true }, ''],
    [{ type: 'null' }, ''],
    [{ type: ['string', 'integer'] }, ''],
    [{ type: 'integer', enum: [1, 2] }, 'enum'],
    [{ type: 'string', enum: ['a'], nullable: true }, 'nullable'],
    [{ type: 'integer', multipleOf: 5 }, 'multipleOf'],
    [{ type: 'array', uniqueItems: true, items: ref }, 'uniqueItems'],
    [{ type: 'string', readOnly: true }, 'readOnly'],
    [{ type: 'string', format: 'email' }, 'format'],
    [{ type: 'string', format: 'uuid', maxLength: 9 }, 'maxLength'],
    [{ type: 'string', enum: ['a'], pattern: '^a$' }, 'pattern'],
    [{ type: 'string', enum: ['a'], default: 'b' }, 'default'],
    [{ type: 'integer', minimum: 1, maximum: 9, default: 0 }, 'default'],
    [{ type: 'number', minimum: 0, exclusiveMinimum: true, default: 0 }, 'default'],
    [{ type: 'boolean', default: 'true' }, 'default'],
    [{ type: 'number', format: 'float' }, 'format'],
    [{ oneOf: [ref, ref] }, 'oneOf'],
    [{ type: 'object', properties: {}, additionalProperties: false, anyOf: [ref] }, 'anyOf'],
    [{ nullable: true, allOf: [ref, ref] }, 'allOf'],
    [{ nullable: true, allOf: [{ type: 'string' }] }, 'allOf'],
    [{ allOf: [ref] }, 'allOf'],
    [{ nullable: true, default: 'a', allOf: [ref] }, 'default'],
    [{ type: 'object' }, ''],
    [{ type: 'object', properties: {} }, ''],
    [{ type: 'object', additionalProperties: ref }, 'additionalProperties'],
    [{ type: 'object', properties: {}, additionalProperties: true }, 'additionalProperties'],
    [{ type: 'array', items: { type: 'string', nullable: true } }, 'items'],
    [{ type: 'object', additionalProperties: false, properties: { a: { type: 'boolean', default: true } } }, 'properties.a'],
  ] as const) {
    assert.deepEqual(schemaOf(schema), at, JSON.stringify(schema))
  }
})

test("a default is found through a field's $ref", () => {
  const files = { [`${SCHEMAS}#/Sort`]: { type: 'string', enum: ['a'], default: 'a' } }
  assert.deepEqual(schemaOf({ type: 'object', additionalProperties: false, properties: { sort: { $ref: '#/Sort' } } }, files), ['properties.sort'])
  for (const sort of [{ nullable: true, allOf: [{ $ref: '#/Sort' }] }, { type: 'array', items: { $ref: '#/Sort' } }]) {
    assert.deepEqual(schemaOf({ type: 'object', additionalProperties: false, properties: { sort } }, files), ['properties.sort'])
  }
})

const json = { content: { 'application/json': {} } }
const sends = (schema: object): object => ({ required: true, content: { 'application/json': { schema } } })
const OPERATION = { operationId: 'doIt', requestBody: sends({}), responses: { '200': json, '400': { content: { 'application/problem+json': {} } } } }
const operationOf = (change: Record<string, unknown>, shared: readonly unknown[] = []) =>
  operationProblems({ ...OPERATION, ...change }, GROUP, resolverOf(SHARED_FILES), 'post', shared).length

test('an operation has an id, one success, JSON bodies, and values in its path and query', () => {
  const inQuery = (schema: object): object => ({ name: 'a', in: 'query', schema })
  assert.equal(operationOf({}), 0)
  assert.equal(operationOf({ parameters: [...TAKES_SHARED, inQuery({ type: 'array', items: { type: 'string', format: 'uuid' } })] }), 0)
  assert.equal(operationOf({ operationId: undefined }), 1)
  assert.equal(operationOf({ operationId: 'do-it' }), 1)
  assert.equal(operationOf({ requestBody: json }), 1)
  assert.equal(operationOf({ requestBody: sends({ nullable: true }) }), 1)
  assert.equal(operationProblems(OPERATION, GROUP, resolverOf({}), 'delete').length, 1)
  assert.equal(operationOf({ responses: { '400': {} } }), 1)
  assert.equal(operationOf({ responses: { '200': json, '201': json } }), 1)
  assert.equal(operationOf({ requestBody: { required: true, content: { 'multipart/form-data': {} } } }), 1)
  assert.equal(operationOf({ responses: { '200': { content: { 'text/csv': {} } } } }), 1)
  assert.equal(operationOf({ parameters: [{ name: 'a', in: 'header', schema: { type: 'string' } }] }), 1)
  assert.equal(operationOf({}, [{ name: 'a', in: 'cookie', schema: { type: 'string' } }]), 1)
  for (const schema of [{ type: 'object' }, { type: 'string', nullable: true }, { nullable: true, allOf: [{}] }, { type: 'array', items: { type: 'integer' } }]) {
    assert.equal(operationOf({ parameters: [inQuery(schema)] }), 1, JSON.stringify(schema))
  }
})

test('a PUT sends the version it read and may be answered 409, or says why it need not', () => {
  const putOf = (operation: object): number => operationProblems({ ...OPERATION, ...operation }, GROUP, resolverOf({}), 'put').length
  const version = { type: 'integer' }
  const body = sends({ type: 'object', required: ['version'], properties: { version } })
  const responses = { ...OPERATION.responses, '409': {} }
  assert.equal(putOf({ requestBody: body, responses }), 0)
  assert.equal(putOf({ requestBody: body }), 1)
  assert.equal(putOf({ requestBody: sends({ type: 'object', required: ['version'], properties: { version: { ...version, nullable: true } } }), responses }), 1)
  assert.equal(putOf({ requestBody: sends({ type: 'object', required: [], properties: { version } }), responses }), 1)
  assert.equal(putOf({ requestBody: sends({ type: 'object', required: ['name'], properties: { name: {} } }) }), 2)
  assert.equal(putOf({ 'x-no-version': 'Only its owner changes it' }), 0)
  assert.equal(putOf({ 'x-no-version': ' ' }), 1)
})

test("a schema does not take the name of an operation's own", () => {
  assert.deepEqual(nameProblems('OrderInput', ['createOrder']), [])
  assert.equal(nameProblems('CreateOrderBody', ['listOrders', 'createOrder']).length, 1)
  assert.equal(nameProblems('createorderresponse', ['createOrder']).length, 1)
})

test('a body that is an array is checked, and a schema that holds itself ends the walk', () => {
  const files = {
    [`${SCHEMAS}#/Node`]: { type: 'object', properties: { children: { type: 'array', items: { $ref: '#/Node' } } } },
  }
  assert.deepEqual(requestProblems({ node: { $ref: '#/Node' }, from: SCHEMAS }, resolverOf(files)), [])
  const numbers = { node: { type: 'array', items: { type: 'integer' } }, from: SCHEMAS }
  assert.deepEqual(fieldsOf(requestProblems(numbers, resolverOf({}))), ['The request body'])
})

test('a pattern both cores read alike passes', () => {
  for (const pattern of ['^[^\\r\\n]*\\S[^\\r\\n]*$', '^[0-9a-f]{32}$', '^(a|b)$', '^[|.]{2}$', '^a\\.b\\|c$', '^[A-Z]{3}-[0-9]{1,4}$', '^[a-z]+(-[a-z0-9]{1,9})*$', '^[^@\\s]+@[^@\\s]+$']) {
    assert.deepEqual(patternProblems(pattern), [], pattern)
  }
})

test('a pattern the cores would read differently, or that counts free text, is named', () => {
  for (const pattern of ['\\S', '^a', 'a$', '^a|b$', '^a\\$', '^a.b$', '^\\d+$', '^[\\w-]+$', '^\\S{1,9}$', '^[^\\r\\n]{0,98}$', '^[\\s\\S]{1,100}$', '^(?:[^\\r\\n]){1,100}$', '^(\\S){1,5}$', '^\\p{L}+$', '^\\bfoo$', '^([a-z]+)*$', '^(a(b+)c){2,}$']) {
    assert.equal(patternProblems(pattern).length, 1, pattern)
  }
})

test('x-messages speaks only of what the field is held to', () => {
  const text = { type: 'string', minLength: 1, maxLength: 64 }
  assert.deepEqual(messageProblems(text), [])
  assert.deepEqual(messageProblems({ ...text, 'x-messages': { required: 'a', type: 'b', minLength: 'c', maxLength: 'd' } }), [])
  assert.equal(messageProblems({ ...text, 'x-messages': { maximum: 'a' } }).length, 1)
  assert.equal(messageProblems({ ...text, 'x-messages': { maxLength: ' ' } }).length, 1)
  assert.equal(messageProblems({ type: 'object', properties: {}, 'x-messages': { required: 'a' } }).length, 1)
})

test('an operation opens itself to everyone, or lists the 401 of the login it needs', () => {
  assert.deepEqual(loginProblems({ security: [], responses: { '200': {} } }), [])
  assert.deepEqual(loginProblems({ responses: { '200': {}, '401': {} } }), [])
  assert.equal(loginProblems({ responses: { '200': {} } }).length, 1)
  assert.equal(loginProblems({ security: [{ login: [] }], responses: { '200': {} } }).length, 1)
})

test('each part of a path is a name or one parameter', () => {
  for (const path of ['/items', '/items/{id}', '/order-items/{orderId}/lines']) assert.deepEqual(pathProblems(path), [], path)
  for (const path of ['/items/{id}:cancel', '/items/{item-id}', '/items/', "/it'ems", '/{a}{b}']) assert.equal(pathProblems(path).length, 1, path)
})

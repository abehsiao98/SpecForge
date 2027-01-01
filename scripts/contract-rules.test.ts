import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loginProblems, messageProblems, pagingProblems, patternProblems, requestProblems, type Resolve } from '../stacks/shared/contract/skeleton/tools/contract-rules.ts'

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

test('an array in a request holds no other text, no numbers and no null, however deep', () => {
  const text = { type: 'string', minLength: 1, maxLength: 64 }
  const body = {
    type: 'object',
    properties: {
      tags: { type: 'array', items: text },
      lines: {
        type: 'array',
        items: { type: 'object', properties: { counts: { type: 'array', items: { type: 'integer' } } } },
      },
      notes: { type: 'array', items: { type: 'object', nullable: true, properties: { text } } },
    },
  }
  const problems = requestProblems({ node: body, from: SCHEMAS }, resolverOf({}))
  assert.deepEqual(fieldsOf(problems), ['tags', 'lines[].counts', 'notes'])
  assert.equal(problems[2], 'notes: an array in a request holds no null.')
})

test('a request has no oneOf or anyOf, however deep', () => {
  const text = { type: 'string', minLength: 1, maxLength: 64 }
  const body = { type: 'object', properties: { kind: { oneOf: [text] }, lines: { type: 'array', items: { anyOf: [text] } } } }
  const problems = requestProblems({ node: body, from: SCHEMAS }, resolverOf({}))
  assert.deepEqual(problems.filter((problem) => problem.includes('oneOf')).map((problem) => problem.split(':')[0]), ['kind', 'lines[]'])
})

test('an object in a request lists its fields: no map and no free-form object, however deep', () => {
  const text = { type: 'string', minLength: 1, maxLength: 64 }
  const body = {
    type: 'object',
    properties: {
      labels: { type: 'object', additionalProperties: text },
      extra: { type: 'object' },
      loose: { additionalProperties: true },
      lines: { type: 'array', items: { type: 'object', additionalProperties: { type: 'array', items: text } } },
    },
  }
  const problems = requestProblems({ node: body, from: SCHEMAS }, resolverOf({}))
  assert.deepEqual(fieldsOf(problems), ['labels', 'extra', 'loose', 'lines[]', 'lines[].*'])
  const map = { node: { type: 'object', additionalProperties: text }, from: SCHEMAS }
  assert.deepEqual(fieldsOf(requestProblems(map, resolverOf({}))), ['The request body'])
})

test('an object made of parts that list their fields passes', () => {
  const text = { type: 'string', minLength: 1, maxLength: 64 }
  const files = { [`${SCHEMAS}#/Named`]: { type: 'object', properties: { name: text } } }
  const body = { type: 'object', allOf: [{ $ref: '#/Named' }, { type: 'object', properties: { note: text } }] }
  assert.deepEqual(requestProblems({ node: body, from: SCHEMAS }, resolverOf(files)), [])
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

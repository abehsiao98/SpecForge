import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LEAK, readAnswer } from './probe/attack.ts'
import { itemProblems, limitOf, refusalProblem, withProbe } from './probe/probe.ts'

test('an attack reads the answer as sent, and knows what gives the inside away', () => {
  const got = readAnswer('HTTP/1.1 401 Unauthorized\r\nContent-Length: 2\r\nX-A: b:c\r\n\r\n{}', 5)
  assert.deepEqual([got.status, got.body, got.headers.get('x-a')], [401, '{}', 'b:c'])
  assert.equal(readAnswer('', 5).status, 0)
  assert.match('at Foo.Bar() in /app/Program.cs:line 12', LEAK)
  assert.match('insert into "probe_items"', LEAK)
  assert.doesNotMatch('{"title":"Not Found","detail":"找不到要求的資源。"}', LEAK)
})

const OPENAPI = `openapi: 3.0.3
paths:
  /health:
    get: {}
components:
  schemas:
    Health:
      $ref: ./components/schemas/shared.yaml#/Health
`

test('the probe goes in front of the contract: a $ref per path and per schema', () => {
  const schemas = 'ProbeStatus:\n  type: string\nProbeItem:\n  type: object\n  properties:\n    id:\n      type: string\n'
  assert.equal(
    withProbe(OPENAPI, schemas),
    `openapi: 3.0.3
paths:
  /probe-items:
    $ref: ./groups/probe.yaml#/listProbeItems
  /probe-items/{id}:
    $ref: ./groups/probe.yaml#/getProbeItem
  /probe-items/total:
    $ref: ./groups/probe.yaml#/totalProbeItems
  /health:
    get: {}
components:
  schemas:
    ProbeStatus:
      $ref: ./components/schemas/probe.yaml#/ProbeStatus
    ProbeItem:
      $ref: ./components/schemas/probe.yaml#/ProbeItem
    Health:
      $ref: ./components/schemas/shared.yaml#/Health
`,
  )
})

test('a contract without a paths: or schemas: line stops the probe', () => {
  assert.throws(() => withProbe('openapi: 3.0.3\n', ''), /paths:/)
})

test('the page sizes are the limit the list takes in the bundled contract', () => {
  const limit = (schema: object): object => ({ name: 'limit', in: 'query', schema })
  const offset = { name: 'offset', in: 'query', schema: { type: 'integer', default: 0, minimum: 0, maximum: 10000 } }
  const contract = (parameters: readonly object[]): object => ({ paths: { '/probe-items': { get: { parameters } } } })
  assert.deepEqual(limitOf(contract([offset, limit({ type: 'integer', default: 25, minimum: 1, maximum: 50 })])), { default: 25, maximum: 50 })
  assert.throws(() => limitOf(contract([offset, limit({ type: 'integer', minimum: 1, maximum: 50 })])), /limit with a default and a maximum/)
  assert.throws(() => limitOf(contract([offset])), /limit with a default and a maximum/)
  assert.throws(() => limitOf({ paths: {} }), /limit with a default and a maximum/)
})

test('a refusal is a 400 whose errors name exactly the field', () => {
  assert.equal(refusalProblem({ status: 400, body: { errors: { 'lines[1].name': ['x'] } } }, 'lines[1].name'), undefined)
  assert.match(refusalProblem({ status: 500, body: {} }, 'name') ?? '', /回 500/)
  assert.match(refusalProblem({ status: 400, body: { title: 'Bad Request' } }, 'name') ?? '', /errors 的 key 是 \[\]/)
  assert.match(refusalProblem({ status: 400, body: { errors: { name: [], Name: [] } } }, 'name') ?? '', /應該只有 name/)
  assert.match(refusalProblem({ status: 400, body: { errors: { name: ['x', 'y'] } } }, 'name') ?? '', /應該只有一句/)
  assert.equal(refusalProblem({ status: 400, body: { errors: { name: ['x'] } } }, 'name', 'x'), undefined)
  assert.match(refusalProblem({ status: 400, body: { errors: { name: ['x'] } } }, 'name', 'z') ?? '', /「z」/)
})

const ITEM = {
  id: '0190c9b0-8d41-7f4e-9a52-3c1d2e4f5a6b',
  name: 'Probe item',
  status: 'active',
  remindAt: '2026-03-01T09:30:00.000Z',
  version: 1,
  createdAt: '2026-03-01T09:30:00.1234567Z',
  updatedAt: '2026-03-01T09:30:00.123Z',
}

test('an item as sent has no problems: times compare as instants', () => {
  assert.deepEqual(itemProblems(ITEM, { name: 'Probe item', status: 'active', remindAt: '2026-03-01T09:30:00Z', version: 1 }), [])
  assert.deepEqual(itemProblems(ITEM), [])
})

test('an item names each way it breaks the contract', () => {
  const item = { ...ITEM, internalNote: 'x', note: null, status: 'Active', createdAt: '2026-03-01T09:30:00+00:00' }
  assert.deepEqual(itemProblems(item, { name: 'Probe item', status: 'active', remindAt: null }), [
    '多了契約沒列的 internalNote',
    'note 是 null：沒有值的選填欄位應該不送',
    'createdAt 是 "2026-03-01T09:30:00+00:00"，應該是 Z 結尾的 UTC',
    'status 是 "Active"，應該是 "active"',
    'remindAt 是 "2026-03-01T09:30:00.000Z"，應該是 null',
  ])
})

test('an optional field that was left out must not come back', () => {
  assert.deepEqual(itemProblems({ ...ITEM, note: 'old' }, { name: 'Probe item' }), ['note 應該不送，卻是 "old"'])
  assert.deepEqual(itemProblems(ITEM, { name: 'Probe item', note: 'new' }), ['少了 note'])
})

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fuzzProblem, withTimes } from './probe/fuzz.ts'

test('every date-time of the contract is held to what the cores take, however deep, and nothing else changes', () => {
  const time = { type: 'string', format: 'date-time' }
  const day = { type: 'string', format: 'date' }
  assert.deepEqual(withTimes({ a: [{ schema: time }], b: { day, n: 1, none: null } }), {
    a: [{ schema: { ...time, pattern: '^(?!00).*Z$' } }],
    b: { day, n: 1, none: null },
  })
})

test('a run that failed tells its failures, or all it said when it never got to testing', () => {
  assert.equal(fuzzProblem(0, 'fine'), undefined)
  assert.equal(fuzzProblem(1, 'phases\n==== FAILURES ====\n- ST101 Server error\n'), '- ST101 Server error')
  assert.equal(fuzzProblem(125, 'docker: no such image\n'), 'docker: no such image')
  assert.equal(fuzzProblem(null, ''), '')
})

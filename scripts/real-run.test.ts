import { test } from 'node:test'
import assert from 'node:assert/strict'
import { commitMismatch, nextName } from './real-run.ts'

test('nextName takes the next number after the highest one for its prefix', () => {
  assert.equal(nextName(['d19', 'd20', 'd20-run.log', 'd9c', 'D7', 'h15'], 'd'), 'd21')
  assert.equal(nextName(['h15'], 'd'), 'd1')
  assert.equal(nextName([], 'h'), 'h1')
})

test('commitMismatch lists committed files init did not write, and written files git does not hold', () => {
  assert.deepEqual(
    commitMismatch(['a.ts', 'pnpm-lock.yaml', 'tsconfig.tsbuildinfo'], ['a.ts', 'apps/web/.env.development']),
    { extra: ['tsconfig.tsbuildinfo'], missing: ['apps/web/.env.development'] },
  )
  assert.deepEqual(commitMismatch(['a.ts', 'pnpm-lock.yaml'], ['a.ts']), { extra: [], missing: [] })
})

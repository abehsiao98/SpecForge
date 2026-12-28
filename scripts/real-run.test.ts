import { test } from 'node:test'
import assert from 'node:assert/strict'
import { commitMismatch, nextName, olderRuns, sharedLetters } from './real-run.ts'

test('nextName takes the next number after the highest one for its prefix', () => {
  assert.equal(nextName(['d19', 'd20', 'd20-run.log', 'd9c', 'D7', 'h15'], 'd'), 'd21')
  assert.equal(nextName(['h15'], 'd'), 'd1')
  assert.equal(nextName([], 'h'), 'h1')
})

test('olderRuns lists the core\'s other projects and their logs, nothing else', () => {
  assert.deepEqual(
    olderRuns(['d19', 'd19.log', 'D20', 'd21', 'd21.log', 'd20-run.log', 'd9c', 'h15', 'h15.log', 'r1'], 'd', 'd21'),
    ['d19', 'd19.log', 'D20'],
  )
  assert.deepEqual(olderRuns(['h1', 'h1.log'], 'h', 'H1'), [])
})

test('sharedLetters lists the cores whose first letter an earlier core has, ignoring case', () => {
  assert.deepEqual(sharedLetters(['dotnet', 'hono']), [])
  assert.deepEqual(sharedLetters(['dotnet', 'hono', 'Deno', 'django']), ['Deno', 'django'])
})

test('commitMismatch lists committed files new-project did not write, and written files git does not hold', () => {
  assert.deepEqual(
    commitMismatch(['a.ts', 'pnpm-lock.yaml', 'tsconfig.tsbuildinfo'], ['a.ts', 'apps/web/.env.development']),
    { extra: ['tsconfig.tsbuildinfo'], missing: ['apps/web/.env.development'] },
  )
  assert.deepEqual(commitMismatch(['a.ts', 'pnpm-lock.yaml'], ['a.ts']), { extra: [], missing: [] })
})

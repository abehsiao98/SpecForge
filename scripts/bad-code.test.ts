import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { loadShared, loadStacks } from '../stacks/registry.ts'
import { STACKS } from '../skills/new-project/scripts/new-project.ts'
import { expected } from './bad-code/bad-code.ts'

test('expected lists each marked line with its rule', () => {
  assert.deepEqual(expected([{ path: 'a.ts', text: 'const a = 1\nlet b // ✗ prefer-const\n' }]), ['a.ts:2 prefer-const'])
})

test('every stack has code written wrong on purpose', async () => {
  const stacks = await loadStacks(STACKS, await loadShared(STACKS))
  assert.deepEqual(stacks.filter((s) => !existsSync(join(import.meta.dirname, 'bad-code', s.id))).map((s) => s.id), [])
})

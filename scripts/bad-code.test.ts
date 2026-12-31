import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadShared, loadStacks } from '../stacks/registry.ts'
import { filesUnder, STACKS } from '../skills/new-project/scripts/new-project.ts'
import { expected, untried, wronglyStopped } from './bad-code/bad-code.ts'

test('expected lists each marked line with its rule', () => {
  assert.deepEqual(expected([{ path: 'a.ts', text: 'const a = 1\nlet b // ✗ prefer-const\n' }]), ['a.ts:2 prefer-const'])
})

test('wronglyStopped lists what was stopped on a line marked right', () => {
  const samples = [{ path: 'a.ts', text: 'const a = 1 // ✓\nlet b // ✗ prefer-const\n' }]
  assert.deepEqual(wronglyStopped(samples, ['a.ts:1 no-var', 'a.ts:2 prefer-const']), ['a.ts:1 no-var（不該擋）'])
})

test('untried lists the bans no sample set off, telling apart bans of one rule', () => {
  const bans = [{ rule: 'no-restricted-syntax', message: 'A.' }, { rule: 'no-restricted-syntax', message: 'B.' }]
  assert.deepEqual(untried(bans, [{ ruleId: 'no-restricted-syntax', message: 'A.' }]), ['沒有樣本：no-restricted-syntax「B.」'])
})

test('every stack has code written wrong on purpose', async () => {
  const stacks = await loadStacks(STACKS, await loadShared(STACKS))
  assert.deepEqual(stacks.filter((s) => !existsSync(join(import.meta.dirname, 'bad-code', s.id))).map((s) => s.id), [])
})

// Biome wraps at 100 (biome.json). A line that fits only with a short project name turns the lint of
// every other new project red.
test('a template line with the project name fits in 100 characters, for a name of up to 40', () => {
  const long = filesUnder(STACKS)
    .filter((path) => /\/skeleton\/.+\.tsx?$/.test(path.replaceAll('\\', '/')))
    .flatMap((path) =>
      readFileSync(join(STACKS, path), 'utf8')
        .split('\n')
        .filter((line) => line.replaceAll('{{PROJECT_NAME}}', 'x'.repeat(40)).length > 100 && line.includes('{{PROJECT_NAME}}'))
        .map((line) => `${path}: ${line.trim()}`),
    )
  assert.deepEqual(long, [])
})

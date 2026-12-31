import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { updateAcceptance } from './update-acceptance.ts'

test('only the acceptance tests of a project are replaced, with its own name in them', () => {
  const project = mkdtempSync(join(tmpdir(), 'update-acceptance-'))
  try {
    assert.throws(() => updateAcceptance(project), /沒有 packages\/acceptance\/src/)
    const src = join(project, 'packages/acceptance/src')
    mkdirSync(src, { recursive: true })
    writeFileSync(join(project, 'package.json'), '{ "name": "my-shop" }')
    writeFileSync(join(project, 'packages/acceptance/actions.ts'), 'own')
    writeFileSync(join(src, 'run.ts'), 'wrong')
    writeFileSync(join(src, 'old.ts'), 'gone')
    const changed = updateAcceptance(project)
    assert.ok(changed.includes('run.ts') && changed.includes('old.ts（刪掉）'))
    assert.equal(existsSync(join(src, 'old.ts')), false)
    assert.doesNotMatch(readFileSync(join(src, 'cli.ts'), 'utf8'), /\{\{[A-Z]/)
    assert.equal(readFileSync(join(project, 'packages/acceptance/actions.ts'), 'utf8'), 'own')
    assert.deepEqual(updateAcceptance(project), [])
  } finally {
    rmSync(project, { recursive: true })
  }
})

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { referenceOf } from '../stacks/shared/acceptance/skeleton/packages/acceptance/src/reference.ts'
import { GROUPS } from './acceptance/acceptance.ts'

// Where an edit's file comes from in this repo. Placeholders do not matter: no edit touches one.
const ROOTS: readonly (readonly [prefix: string, folder: string])[] = [
  ['specs/', 'scripts/acceptance/project/specs/'],
  ['packages/', 'stacks/shared/acceptance/skeleton/packages/'],
  ['apps/web/', 'stacks/web/nextjs/probe/'],
]

test('every edit that gets the sample wrong finds its place, exactly once', () => {
  for (const { what, edits } of GROUPS) {
    for (const { path, from } of edits) {
      const [prefix, folder] = ROOTS.find(([start]) => path.startsWith(start)) ?? ['', '']
      const file = join(import.meta.dirname, '..', folder, path.slice(prefix.length))
      assert.ok(existsSync(file), `${what}：沒有 ${path}`)
      assert.equal(readFileSync(file, 'utf8').replaceAll('\r\n', '\n').split(from).length, 2, `${what}：${path} 裡要剛好有一處「${from}」`)
    }
  }
})

test('a row is picked by several columns, and by a value of another row', () => {
  const found = referenceOf('loans[borrower=小明][book_id=books[title=[甲]=乙][copies=1].id].id')
  assert.deepEqual(found, { table: 'loans', where: [['borrower', '小明'], ['book_id', 'books[title=[甲]=乙][copies=1].id']], column: 'id' })
  assert.deepEqual(referenceOf('books[title=[甲]=乙][copies=1].id')?.where, [['title', '[甲]=乙'], ['copies', '1']])
  for (const text of ['小王子', 'books', 'books[小王子]', 'books[title=小王子']) assert.equal(referenceOf(text), undefined, text)
})

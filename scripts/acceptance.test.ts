import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { askedAgain, askedForEach, comparedIn, readInVain } from '../stacks/shared/acceptance/skeleton/packages/acceptance/src/growth.ts'
import { referenceOf } from '../stacks/shared/acceptance/skeleton/packages/acceptance/src/reference.ts'
import { GROUPS } from './acceptance/acceptance.ts'

// Where an edit's file comes from in this repo. Placeholders do not matter: no edit touches one.
const ROOTS: readonly (readonly [prefix: string, folder: string])[] = [
  ['services/core/src/', 'stacks/core/hono/probe/src/'],
  ['services/core/Api/', 'stacks/core/dotnet/probe/Api/'],
  ['specs/', 'scripts/acceptance/project/specs/'],
  ['packages/', 'stacks/shared/acceptance/skeleton/packages/'],
  ['apps/web/components/ui/', 'stacks/web/nextjs/skeleton/components/ui/'],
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

const asked = (...calls: readonly (readonly [query: string, calls: number, rows?: number])[]) =>
  calls.map(([query, times, rows = times]) => ({ query, calls: times, rows }))

test('only one question asked again and again is a loop', () => {
  assert.equal(askedAgain(asked(['list', 1], ['user', 2]), asked(['list', 1], ['user', 22]))?.query, 'user')
  // Nothing to ask about before: a split query asks for the children once there is a parent.
  assert.equal(askedAgain(asked(['list', 1]), asked(['list', 1], ['children', 1], ['tags', 1])), undefined)
  const body = (lines: number) => ({ order: { lines: Array.from({ length: lines }, () => ({})) } })
  assert.equal(askedForEach(body(3), asked(['product', 3]))?.query, 'product')
  // Read before and after it is saved, or the two accounts of a transfer.
  assert.equal(askedForEach(body(2), asked(['order', 2])), undefined)
  assert.equal(askedForEach(body(3), asked(['order', 2], ['products', 1])), undefined)
  // A checkout is sent no list, but asks for each line of the cart.
  assert.equal(askedForEach({}, asked(['product', 5]))?.query, 'product')
})

test('rows that are answered are not read in vain', () => {
  const page = (replies: number) => ({ items: [{ replies: Array.from({ length: replies }, () => ({})) }], total: 1 })
  assert.equal(readInVain({ body: page(1), asked: asked(['all', 1, 3]) }, { body: page(1), asked: asked(['all', 1, 43]) }), 40)
  assert.equal(readInVain({ body: page(1), asked: asked(['top', 1, 1], ['replies', 1, 1]) }, { body: page(21), asked: asked(['top', 1, 1], ['replies', 1, 21]) }), 0)
})

test('an index is asked only for a column compared with a value', () => {
  const filters: readonly (readonly [filter: string, names: readonly string[]])[] = [
    ['(status = $1)', ['status']],
    ["((status)::text = 'active'::text)", ['status']],
    ['((owner_id = $1) AND (due >= $2))', ['owner_id', 'due']],
    ['(id = ANY ($1))', ['id']],
    ['(enrolled < capacity)', []],
    ['(status <> $1)', []],
    ['(lower(title) = $1)', []],
    ['(lower((title)::text) = $1)', []],
    ['(jsonb_array_length(lines) > 0)', []],
    ["(title ~~ '%a%'::text)", []],
    ['((status = $1) OR (owner_id = $2))', []],
    ['(deleted_at IS NULL)', []],
  ]
  for (const [filter, names] of filters) assert.deepEqual(comparedIn(filter), names, filter)
})

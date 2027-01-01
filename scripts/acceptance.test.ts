import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { askedAgain, askedForEach, comparedIn, readInVain } from '../stacks/shared/acceptance/skeleton/packages/acceptance/src/growth.ts'
import { parentsOf, referenceOf } from '../stacks/shared/acceptance/skeleton/packages/acceptance/src/reference.ts'
import { shotOf } from '../stacks/shared/acceptance/skeleton/packages/acceptance/src/shot.ts'
import { filesUnder } from '../skills/new-project/scripts/new-project.ts'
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

test('no template file holds the name or the time zone of a project it was tried in', () => {
  const root = join(import.meta.dirname, '..', 'stacks')
  const held = filesUnder(root).filter((path) => /real.?run.?(hono|dotnet)|Asia\/Taipei/i.test(readFileSync(join(root, path), 'utf8')))
  assert.deepEqual(held, [])
})

test('a picture of a long example keeps its end, its person, and a name every system takes', () => {
  const long = (rule: string): string => `orders.feature：${rule}：${'很長的例子'.repeat(30)}結尾`
  assert.ok(Buffer.byteLength(`${shotOf(long('甲'), '小明')}.png`) < 255)
  assert.ok(shotOf(long('甲'), '小明').endsWith('結尾-小明'))
  assert.notEqual(shotOf(long('甲'), '小明'), shotOf(long('乙'), '小明'))
  assert.equal(shotOf('a.feature：規則：例子', '小明'), 'a-feature-規則-例子-小明')
})

test('a row is picked by several columns, and by a value of another row', () => {
  const found = referenceOf('loans[borrower=小明][book_id=books[title=[甲]=乙][copies=1].id].id')
  assert.deepEqual(found, { table: 'loans', where: [['borrower', '小明'], ['book_id', 'books[title=[甲]=乙][copies=1].id']], column: 'id' })
  assert.deepEqual(referenceOf('books[title=[甲]=乙][copies=1].id')?.where, [['title', '[甲]=乙'], ['copies', '1']])
  for (const text of ['小王子', 'books', 'books[小王子]', 'books[title=小王子']) assert.equal(referenceOf(text), undefined, text)
})

test('the row a changed row belongs to may have a new version', () => {
  const links = [{ table: 'lines', name: 'order_id', parent: 'orders', parentColumn: 'id' }, { table: 'lines', name: 'note', parent: null, parentColumn: null }]
  const orders = ['1', '2'].map((id) => ({ table: 'orders', key: `orders ${id}`, values: { id } }))
  const line = { table: 'lines', key: 'lines 9', values: { id: '9', order_id: '1', note: '2' } }
  assert.deepEqual([...parentsOf(links, [line], orders)], ['orders 1'])
  assert.deepEqual([...parentsOf(links, [{ ...line, values: { ...line.values, order_id: null } }], orders)], [])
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

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'

const MERGE = join(import.meta.dirname, '..', 'skills', 'build-product', 'scripts', 'merge.ts')
const TRUTH = 'specs/truth/features'
const rule = (title: string, example: string, note = ''): string =>
  `  Rule: ${title}\n${note === '' ? '' : `    ${note}\n`}\n    Example: ${example}\n      When 做\n      Then 好\n`
const FIRST = `Feature: 新增\n  小明想記下待辦。\n  - 畫面：綠色\n\n${rule('標題最多 100 字', '100 字')}\n${rule('標題要填', '沒填')}`

const roots: string[] = []
after(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))
const project = (files: Readonly<Record<string, string>>) => {
  const root = mkdtempSync(join(tmpdir(), 'merge-'))
  roots.push(root)
  const write = (path: string, text: string): void => {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  for (const [path, text] of Object.entries(files)) write(path, text)
  const merge = (...args: string[]) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [MERGE, ...args], { cwd: root, encoding: 'utf8' })
    return { code: status, output: stdout + stderr }
  }
  const read = (file: string): string => readFileSync(join(root, TRUTH, file), 'utf8')
  return { write, merge, read, files: () => (existsSync(join(root, TRUTH)) ? readdirSync(join(root, TRUTH)) : []) }
}

test('a first round goes in word for word, without what is only said to the user', () => {
  const p = project({ 'specs/plans/001-todo/acceptance/creation.feature': FIRST })
  assert.match(p.merge('try', '001-todo').output, /新增「標題要填」/)
  assert.deepEqual(p.files(), [])
  assert.equal(p.merge('001-todo').code, 0)
  assert.equal(p.read('creation.feature'), `Feature: 新增\n\n${rule('標題最多 100 字', '100 字')}\n${rule('標題要填', '沒填')}`)
})

test('a later round changes a rule in its place, takes one away, and may be merged again after a change', () => {
  const second = `Feature: 調整\n  刪除：標題要填\n\n${rule('標題最多 50 字', '50 字', '原本：標題最多 100 字')}\n${rule('可以置頂', '一筆')}`
  const p = project({ 'specs/plans/001-todo/acceptance/creation.feature': FIRST, 'specs/plans/002-more/acceptance/creation.feature': second })
  const { output } = p.merge('002-more')
  assert.match(output, /刪掉「標題要填」/)
  assert.match(output, /「標題最多 100 字」改成「標題最多 50 字」/)
  assert.equal(p.read('creation.feature'), `Feature: 調整\n\n${rule('標題最多 50 字', '50 字')}\n${rule('可以置頂', '一筆')}`)
  p.write('specs/plans/002-more/acceptance/creation.feature', second.replaceAll('置頂', '釘選'))
  p.merge('002-more')
  assert.doesNotMatch(p.read('creation.feature'), /置頂/)
})

test('a file left without rules goes', () => {
  const p = project({ 'specs/plans/001-todo/acceptance/a.feature': `Feature: a\n\n${rule('甲', '一')}` })
  p.merge('001-todo')
  p.write('specs/plans/002-no/acceptance/global.feature', 'Feature: 全部\n  刪除：甲\n')
  p.merge('002-no')
  assert.deepEqual(p.files(), [])
})

test("the AI's examples stay while their rule does, and go when it is changed", () => {
  const ai = `Feature: 新增\n\n${rule('標題最多 100 字', 'AI 的一')}\n${rule('標題要填', 'AI 的二')}`
  const p = project({ 'specs/plans/001-todo/acceptance/creation.feature': FIRST })
  p.merge('001-todo')
  p.write(`${TRUTH}/creation.ai.feature`, ai)
  p.merge('001-todo')
  assert.equal(p.read('creation.ai.feature'), ai)
  // Only the example changes, the title stays: the AI's may no longer hold either.
  p.write('specs/plans/002-more/acceptance/creation.feature', `Feature: 新增\n\n${rule('標題要填', '只有空白', '原本：標題要填')}`)
  assert.match(p.merge('002-more').output, /creation\.ai\.feature 拿掉「標題要填」底下 AI 加的例子：AI 的二/)
  assert.doesNotMatch(p.read('creation.ai.feature'), /AI 的二/)
  assert.match(p.read('creation.ai.feature'), /AI 的一/)
})

test('a title that names no rule, or one that is there already, is said, and nothing is written', () => {
  const p = project({
    'specs/plans/001-todo/acceptance/creation.feature': FIRST,
    'specs/plans/002-more/acceptance/other.feature': `Feature: x\n  刪除：標題必填\n\n${rule('標題要填', '沒填')}`,
  })
  const { code, output } = p.merge('002-more')
  assert.equal(code, 2)
  assert.match(output, /「刪除：標題必填」：以前的輪沒有/)
  assert.match(output, /「標題要填」：已經有同樣標題的規則/)
  assert.deepEqual(p.files(), [])
})

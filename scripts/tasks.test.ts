import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, describe, test } from 'node:test'

const BUILD = join(import.meta.dirname, '..', 'skills', 'build-product')
const TASKS = join(BUILD, 'scripts', 'tasks.ts')
const PLAN = 'specs/plans/001-todo'
const ADD = `${PLAN}/acceptance/add-todo.feature`
const PAGE = `${PLAN}/ui/index.html`
const DATA = 'specs/truth/data/data-model.dbml'
const API = 'specs/truth/contracts/openapi.yaml'
const feature = (end: string, name = 'todo-creation'): string => `specs/truth/features/${end}/todos/${name}.feature`

const gherkin = (...rules: string[]): string => `Feature: x\n${rules.map((rule) => `\n  Rule: ${rule}\n    Example: x\n`).join('')}`

const DESIGN = ['資料模型', 'API 契約', '確認結構變更', 'Gherkin 和 DSL']
const LAST = '全部檢查和 commit'
// What to redo is not known until `start` has seen the new acceptance rules or prototype.
const AGAIN = '驗收 Gherkin 或雛形改了，還沒算出要重做哪幾行\n接著做 Phase 「準備」\n'

const folders: string[] = []
// All at once: one after the other takes longer than the tests.
after(() => Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true }))))
const folder = (): string => {
  const root = mkdtempSync(join(tmpdir(), 'tasks-'))
  folders.push(root)
  return root
}

// The script commits as well, so whoever runs the tests need not have told git who they are.
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com' }
const execute = (file: string, args: string[], cwd: string, input = ''): Promise<{ code: number | null; output: string }> =>
  new Promise((resolve) => {
    const child = execFile(file, args, { cwd, env }, (_error, stdout, stderr) => resolve({ code: child.exitCode, output: stdout + stderr }))
    child.stdin?.on('error', () => {}) // git ends without reading it, which on Linux fails the write
    child.stdin?.end(input)
  })

// What a test does in the project in one folder.
const inside = (root: string) => {
  const git = async (...args: string[]): Promise<string> => {
    const { code, output } = await execute('git', ['-c', 'core.autocrlf=false', ...args], root)
    assert.equal(code, 0, output)
    return output.trim()
  }
  const write = (file: string, text = `${file} ${Math.random()}\n`): void => {
    mkdirSync(dirname(join(root, file)), { recursive: true })
    writeFileSync(join(root, file), text)
  }
  const run = (args: string[], text = '') => execute(process.execPath, [TASKS, ...args], root, text)
  const tasks = async (command: string, lines: string[] = [], text = ''): Promise<string> => {
    const { code, output } = await run([command, '001-todo', ...lines], text)
    assert.equal(code, 0, output)
    return output
  }
  const file = join(root, PLAN, 'tasks.md')
  const read = (): string => readFileSync(file, 'utf8')
  const rows = (): string[] => read().split('\n').filter((line) => /^- \[/.test(line)).map((line) => line.replace(/^- \[ \] /, '').replace(/^- \[x\] /, 'x '))
  const under = (name: string): string[] => {
    const lines = read().split('\n')
    const from = lines.findIndex((line) => line.slice(6) === name) + 1
    assert.ok(from > 0, `no line ${name}`)
    const length = lines.slice(from).findIndex((line) => !line.startsWith('  '))
    return lines.slice(from, from + length).map((line) => line.slice(4))
  }
  const next = (): string | undefined => rows().find((row) => !row.startsWith('x '))
  const start = (): string => /^起點：(.+)$/m.exec(read())?.[1] ?? ''

  return { root, git, write, run, tasks, read, rows, under, next, start, exists: () => existsSync(file) }
}

// A project whose first round has been reviewed and committed.
const project = async (files: Record<string, string> = {}) => {
  const p = inside(folder())
  await p.git('init', '--quiet', '--initial-branch', 'main')
  p.write('specs/truth/techstack.md')
  for (const [name, text] of Object.entries({ [ADD]: 'Feature: 新增\n\n  Rule: 標題最多 100 字\n    Example: 100 字\n', ...files })) p.write(name, text)
  await p.git('add', '--all')
  await p.git('commit', '--quiet', '--message', 'init')
  return p
}

// Every line done once, each design line having written its part of the specs. Made once, then copied.
let done: Promise<string> | undefined
const finished = async () => copyOf(await (done ??= finish()))
const copyOf = (from: string) => {
  const root = folder()
  cpSync(from, root, { recursive: true })
  return inside(root)
}
const finish = async (): Promise<string> => {
  const p = await project()
  await p.tasks('start')
  const writes: Record<string, string[]> = { 資料模型: [DATA], 'API 契約': [API], 'Gherkin 和 DSL': [feature('core'), feature('web'), 'specs/truth/features/web/todos/dsl.md'] }
  for (let line = p.next(); line; line = p.next()) {
    for (const file of writes[line] ?? []) p.write(file, file.endsWith('.feature') ? gherkin('標題最多 100 字') : undefined)
    await p.tasks('done', [line])
    assert.notEqual(p.next(), line)
  }
  await p.git('add', '--all')
  await p.git('commit', '--quiet', '--message', 'feat: todo')
  return p.root
}

// One at a time they take most of a minute: every step starts a program.
describe('tasks.ts', { concurrency: 8 }, () => {
  test('a new round asks which pages the prototype changed, then lists them', async () => {
    const p = await project({ [PAGE]: '<h1>清單</h1>' })
    assert.match(await p.tasks('start'), /先找出雛形改到哪些畫面：之前沒有雛形/)
    assert.equal(p.exists(), false)

    const output = await p.tasks('start', ['清單', '全部做完的'])
    assert.deepEqual(p.rows(), [...DESIGN, '畫面：清單', '畫面：全部做完的', LAST])
    assert.equal(p.start(), await p.git('rev-parse', '--short', 'HEAD'))
    assert.match(output, /下一行：資料模型\n叫 specforge:design-database，附上：specs\/plans\/001-todo\/ 的「資料模型」/)
    assert.doesNotMatch(p.read(), /→|\{\{/)
  })

  test('compares the prototype with the last round that had one', async () => {
    const p = await project({ 'specs/plans/000-old/ui/index.html': 'old', [PAGE]: 'new' })
    assert.match(await p.tasks('start'), /和 specs\/plans\/000-old\/ui\/ 比/)
  })

  test('a round that only changes the look has no design lines', async () => {
    const p = await project({ [ADD]: 'Feature: 新增\n  畫面：按鈕改成綠色\n', [PAGE]: 'x' })
    await p.tasks('start', ['清單'])
    assert.deepEqual(p.rows(), ['畫面：清單', LAST])
  })

  test('adds what the design asks for, end by end with core first', async () => {
    const p = await project()
    await p.tasks('start')
    p.write(DATA)
    await p.tasks('done', ['資料模型'])
    assert.deepEqual(p.rows(), ['x 資料模型', ...DESIGN.slice(1), '接上資料模型和契約', LAST])

    p.write(API)
    await p.tasks('done', ['API 契約'])
    assert.match(await p.tasks('done', ['確認結構變更']), /下一行：Gherkin 和 DSL/)
    for (const file of [feature('web'), feature('core', 'shared-list'), feature('core'), feature('web', 'shared-list'), 'specs/truth/features/core/dsl.md']) p.write(file)
    const before = p.read()
    const ask = /^還沒打勾，先排好這幾個 feature 的先後：todos\/shared-list、todos\/todo-creation\n/
    assert.match(await p.tasks('done', ['Gherkin 和 DSL']), ask)
    assert.match(await p.tasks('done', ['Gherkin 和 DSL', 'todos/todo-creation']), ask, 'one is still missing')
    assert.equal(p.read(), before)
    await p.tasks('done', ['Gherkin 和 DSL', 'todos/todo-creation', 'todos/shared-list'])
    assert.deepEqual(p.rows().slice(4), [
      '接上資料模型和契約',
      'core 的測試', '審 core 的測試', 'core/todos/todo-creation', 'core/todos/shared-list',
      'web 的測試', '審 web 的測試', 'web/todos/todo-creation', 'web/todos/shared-list',
      LAST,
    ])
    assert.doesNotMatch(p.read(), /^ {2}/m, 'the first time, every line is done as a whole')
  })

  test('each feature is refactored before the next one is written', async () => {
    const p = await project()
    await p.tasks('start')
    for (const line of DESIGN.slice(0, 3)) await p.tasks('done', [line])
    for (const name of ['todo-creation', 'shared-list']) p.write(feature('core', name))
    await p.tasks('done', ['Gherkin 和 DSL', 'todos/todo-creation', 'todos/shared-list'])
    for (const line of ['core 的測試', '審 core 的測試']) await p.tasks('done', [line])

    const [first, second] = ['core/todos/todo-creation', 'core/todos/shared-list']
    assert.match(await p.tasks('done', [first]), /下一行：重構 core\/todos\/todo-creation\n叫 specforge:refactor-product-code，/)
    assert.match(await p.tasks('done', [`重構 ${first}`]), /下一行：core\/todos\/shared-list\n/)
    await p.tasks('done', [second])
    assert.deepEqual(p.rows().slice(-5), [`x ${first}`, `x 重構 ${first}`, `x ${second}`, `重構 ${second}`, LAST])

    await p.tasks('done', [`重構 ${second}`])
    await p.tasks('redo', [first], '少了一種情況')
    await p.tasks('done', [first])
    assert.equal(p.next(), `重構 ${first}`, 'changed again, so refactored again')
    assert.deepEqual(p.under(`重構 ${first}`), [], 'why it was changed is not something to refactor')
  })

  test('a product that is wrong goes back through the tests, and again when their review sends the example back', async () => {
    const p = await finished()
    const seen: (string | undefined)[] = []
    const step = (): void => void seen.push(p.next())
    assert.match(await p.tasks('start'), /每一行都打勾了/)

    const wrong = '成品不對：標題前面打了全形空白，`just dev` 跳出 "錯誤"，應該自動去掉'
    await p.tasks('redo', ['Gherkin 和 DSL', 'web 的測試', '審 web 的測試', 'web/todos/todo-creation'], wrong)
    await p.tasks('redo', ['畫面：清單'], '修好之後，整個畫面和雛形再比一次')
    step()
    p.write(feature('web'))
    await p.tasks('done', ['Gherkin 和 DSL'])
    step()
    await p.tasks('done', ['web 的測試'])
    step()
    assert.deepEqual(p.under('審 web 的測試'), [`[ ] ${wrong}`])

    const again = '例子只有半形空白，全形的會放過'
    await p.tasks('redo', ['Gherkin 和 DSL'], again)
    await p.tasks('done', ['審 web 的測試'])
    step()
    p.write(feature('web'))
    await p.tasks('done', ['Gherkin 和 DSL'])
    step()
    assert.deepEqual(p.under('web 的測試'), [`[x] ${wrong}`, `[ ] ${again}`])
    await p.tasks('done', ['web 的測試'])
    step()
    assert.deepEqual(p.under('審 web 的測試'), [`[x] ${wrong}`, `[ ] ${again}`])
    await p.tasks('done', ['審 web 的測試'])
    step()
    await p.tasks('done', ['web/todos/todo-creation'])
    step()
    await p.tasks('done', ['重構 web/todos/todo-creation'])
    step()
    assert.deepEqual(p.under('畫面：清單'), ['[ ] 整行都要做', '[ ] 修好之後，整個畫面和雛形再比一次'])
    await p.tasks('done', ['畫面：清單'])
    step()
    assert.match(await p.tasks('done', [LAST]), /每一行都打勾了/)

    assert.deepEqual(seen, ['Gherkin 和 DSL', 'web 的測試', '審 web 的測試', 'Gherkin 和 DSL', 'web 的測試', '審 web 的測試', 'web/todos/todo-creation', '重構 web/todos/todo-creation', '畫面：清單', LAST])
    assert.ok(p.rows().includes('x core 的測試'), 'core was never touched')
  })

  test('a finished round that is reopened counts from the last commit and has nothing to tell yet', async () => {
    const p = await finished()
    const before = p.start()
    await p.tasks('note', ['要告訴使用者的'], '上次說過的：做法')
    await p.tasks('note', ['確認結構變更'], '使用者同意：標題改成 50 字')
    await p.git('commit', '--quiet', '--all', '--message', 'feat: todo')
    await p.tasks('redo', ['畫面：清單'], '按鈕是藍色的')
    assert.notEqual(p.start(), before)
    assert.equal(p.start(), await p.git('rev-parse', '--short', 'HEAD'))
    assert.doesNotMatch(p.read(), /上次說過的/)
    assert.deepEqual(p.under('確認結構變更'), [], 'what the user agreed to last time says nothing about the next change')
    assert.deepEqual(p.rows().slice(-2), ['畫面：清單', LAST])
    assert.deepEqual(p.under('畫面：清單'), ['[ ] 整行都要做', '[ ] 按鈕是藍色的'], 'a new line is done as a whole')
  })

  test('a round whose last commit never happened goes on where it was', async () => {
    const p = await finished()
    await p.git('reset', '--quiet', '--soft', 'HEAD~1')
    await p.tasks('note', ['要告訴使用者的'], '還沒說過的：做法')
    const before = p.start()
    await p.tasks('redo', ['web 的測試'], '太鬆')
    assert.equal(p.start(), before)
    assert.match(p.read(), /還沒說過的/)
    await p.tasks('done', ['web 的測試'])
    assert.deepEqual(p.rows().filter((row) => !row.startsWith('x ')), ['審 web 的測試', LAST])
  })

  test('a spec changed halfway goes back to the design, saying which rules', async () => {
    const p = await project()
    await p.tasks('start')
    p.write(DATA)
    await p.tasks('done', ['資料模型'])
    p.write(ADD, 'Feature: 新增\n\n  Rule: 標題最多 50 字\n    Example: 50 字\n')

    assert.match(await p.tasks('start'), /改回沒打勾或加上的：資料模型/)
    assert.deepEqual(p.under('資料模型'), ['[ ] 驗收改了 add-todo.feature：加上「標題最多 50 字」、拿掉「標題最多 100 字」'])
    assert.deepEqual(p.under('API 契約'), [], 'a line not done yet reads the new spec anyway')
    assert.equal(p.start(), await p.git('rev-parse', '--short', 'HEAD'))
    const text = p.read()
    await p.tasks('start')
    assert.equal(p.read(), text, 'the same change is not told twice')
  })

  test('while a changed spec waits for start, done does not say what is next', async () => {
    const p = await project()
    await p.tasks('start')
    p.write(ADD, gherkin('標題最多 50 字'))
    assert.equal(await p.tasks('done', ['資料模型']), AGAIN)
    await p.git('add', '--all')
    await p.git('commit', '--quiet', '--message', 'mine')
    assert.equal(await p.tasks('done', ['API 契約']), AGAIN, 'the user committed it')
    assert.match(await p.tasks('start'), /改回沒打勾或加上的：資料模型、API 契約\n下一行：資料模型\n/)
    assert.match(await p.tasks('done', ['資料模型']), /下一行：API 契約\n/)
  })

  test('start commits the specs of the round, and nothing else the user changed', async () => {
    const p = await project()
    await p.tasks('start')
    p.write(ADD, gherkin('標題最多 50 字'))
    p.write('notes.txt')
    assert.match(await p.tasks('start'), /^存成 commit 了：docs: 001-todo 的驗收 Gherkin 和雛形\n/)
    assert.equal(await p.git('log', '-1', '--format=%s'), 'docs: 001-todo 的驗收 Gherkin 和雛形', 'the user may not have reviewed the prototype')
    assert.deepEqual((await p.git('show', '--name-only', '--format=', 'HEAD')).split('\n'), [ADD, `${PLAN}/tasks.md`])
    assert.equal(await p.git('status', '--short', '--', 'notes.txt'), '?? notes.txt')
    assert.doesNotMatch(await p.tasks('start'), /存成 commit/, 'what is left to do is not a spec')
  })

  test('a project inside another repository stops before touching either', async () => {
    const outer = folder()
    const p = inside(join(outer, 'app'))
    p.write(ADD, gherkin('標題最多 100 字'))
    p.write('../half-done.txt')
    await execute('git', ['init', '--quiet'], outer)
    for (const args of [['start', '001-todo'], ['redo', '001-todo', 'web 的測試']]) {
      p.write(`${PLAN}/tasks.md`, '# 001-todo 做到哪裡\n')
      const { code, output } = await p.run(args, '太鬆')
      assert.equal(code, 2)
      assert.match(output, /這個專案放在別的 git repo 裡：.*app 整個搬到外面/)
      assert.equal(p.read(), '# 001-todo 做到哪裡\n')
      assert.equal((await execute('git', ['status', '--short'], outer)).output, '?? app/\n?? half-done.txt\n')
    }
  })

  test('what the design finds missing is asked in one go, after both designs and before the confirmation', async () => {
    const p = await project()
    await p.tasks('start')
    await p.tasks('redo', ['問沒寫到的事'], '標題空白：擋下來或照存，建議擋下來')
    assert.match(await p.tasks('done', ['資料模型']), /下一行：API 契約\n/)
    await p.tasks('redo', ['問沒寫到的事'], '同名的待辦：可以或不行，建議可以')
    assert.match(await p.tasks('done', ['API 契約']), /下一行：問沒寫到的事\n接著做 Phase 「問沒寫到的事」\n- \[ \] 標題空白：.*\n- \[ \] 同名的待辦：.*\n$/)

    await p.tasks('note', ['問沒寫到的事'], '標題空白：擋下來\n同名的待辦：可以')
    assert.match(await p.tasks('start'), /下一行：問沒寫到的事\n[^]*\n- 標題空白：擋下來\n- 同名的待辦：可以\n$/, 'interrupted here, the answers are still there')
    p.write(ADD, gherkin('標題最多 100 字', '標題不能空白'))
    assert.equal(await p.tasks('done', ['問沒寫到的事']), AGAIN, 'the line after this one would skip the design')
    assert.match(await p.tasks('start'), /下一行：資料模型\n.*\n- \[ \] 驗收改了 add-todo\.feature：加上「標題不能空白」\n$/)
    assert.deepEqual(p.rows(), ['資料模型', 'API 契約', 'x 問沒寫到的事', '確認結構變更', 'Gherkin 和 DSL', LAST])
  })

  test('a changed look goes back to the Gherkin only, a changed prototype to its pages', async () => {
    const p = await project({ [PAGE]: 'one' })
    await p.tasks('start', ['清單', '設定'])
    for (const line of DESIGN) await p.tasks('done', [line])
    await p.tasks('done', ['畫面：清單'])
    p.write(ADD, 'Feature: 新增\n  - 畫面：按鈕是綠色的\n\n  Rule: 標題最多 100 字\n    Example: 100 字\n')
    await p.tasks('start')
    assert.deepEqual(p.rows(), ['x 資料模型', 'x API 契約', 'x 確認結構變更', 'Gherkin 和 DSL', 'x 畫面：清單', '畫面：設定', LAST])

    p.write(PAGE, 'two')
    assert.match(await p.tasks('start'), /先找出雛形改到哪些畫面：看 git diff/)
    assert.ok(p.rows().includes('x 畫面：清單'))
    await p.tasks('start', ['清單'])
    assert.deepEqual(p.under('畫面：清單'), ['[ ] 雛形改了'])
    await p.tasks('done', ['畫面：清單'])
    await p.tasks('start', ['清單'])
    assert.ok(p.rows().includes('x 畫面：清單'), 'naming the page again does not undo it')
  })

  test('a prototype that cannot do what the rule says is changed before the tests, then its pages follow', async () => {
    const p = await project({ [PAGE]: 'one' })
    await p.tasks('start', ['清單'])
    for (const line of [...DESIGN, '畫面：清單', LAST]) await p.tasks('done', [line])
    await p.git('add', '--all')
    await p.git('commit', '--quiet', '--message', 'feat: todo')

    const wrong = '成品不對：捲到最下面看不到提示，審過的是「看到錯誤提示」'
    await p.tasks('redo', ['Gherkin 和 DSL', '雛形'], wrong)
    assert.match(await p.tasks('start'), /下一行：雛形\n叫 specforge:draw-prototype，附上：specs\/plans\/001-todo\/ 的「雛形」\n- \[ \] 成品不對：.*\n$/)
    assert.deepEqual(p.under('雛形'), [`[ ] ${wrong}`], 'only what is wrong, the rest of the prototype stays')

    p.write(PAGE, 'two')
    assert.equal(await p.tasks('done', ['雛形']), AGAIN)
    assert.match(await p.tasks('start'), /^存成 commit 了：.*\n先找出雛形改到哪些畫面：看 git diff/)
    assert.match(await p.tasks('start', ['清單']), /下一行：Gherkin 和 DSL\n/)
    assert.deepEqual(p.under('畫面：清單'), ['[ ] 雛形改了'])
    assert.deepEqual(p.rows(), ['x 雛形', 'x 資料模型', 'x API 契約', 'x 確認結構變更', 'Gherkin 和 DSL', '畫面：清單', LAST])
  })

  test('a sentence changed in the DSL goes back to the tests of that end, not to its features', async () => {
    const p = await finished()
    await p.tasks('redo', ['Gherkin 和 DSL'], '「清單是空的」沒寫要等載入完')
    p.write('specs/truth/features/web/todos/dsl.md')
    await p.tasks('done', ['Gherkin 和 DSL'])
    assert.deepEqual(p.rows().filter((row) => !row.startsWith('x ')), ['web 的測試', '審 web 的測試', LAST])
  })

  // The user looks at the same git screen, so what they do there must not change what is left to do.
  test('unstaging or committing halfway does not change what is left to do', async () => {
    const halfway = await project()
    await halfway.tasks('start')
    halfway.write(DATA)
    halfway.write(API)
    for (const line of DESIGN.slice(0, 3)) await halfway.tasks('done', [line])
    halfway.write(feature('core'))
    const lines = async (between: (p: ReturnType<typeof inside>) => unknown): Promise<string[]> => {
      const p = copyOf(halfway.root)
      await between(p)
      await p.tasks('done', ['Gherkin 和 DSL'])
      await between(p)
      await p.tasks('done', ['接上資料模型和契約'])
      return p.rows()
    }
    const expected = await lines(() => {})
    assert.deepEqual(expected.slice(4), ['x 接上資料模型和契約', 'core 的測試', '審 core 的測試', 'core/todos/todo-creation', LAST])
    assert.deepEqual(await lines((p) => p.git('reset', '--quiet')), expected, 'the user unstages everything')
    assert.deepEqual(await lines((p) => p.git('add', '--all')), expected, 'the user or a skill stages everything')
    const commit = async (p: ReturnType<typeof inside>): Promise<void> => {
      await p.git('add', '--all')
      await p.git('commit', '--quiet', '--message', 'half')
    }
    assert.deepEqual(await lines(commit), expected, 'the user commits everything')
  })

  test('on another computer, what is already in the commit is not done again', async () => {
    const p = await project()
    await p.tasks('start')
    p.write(DATA)
    p.write(API)
    for (const line of DESIGN.slice(0, 3)) await p.tasks('done', [line])
    await p.git('add', '--all')
    await p.git('commit', '--quiet', '--message', 'half')
    const root = folder()
    await p.git('clone', '--quiet', p.root, root)
    const other = inside(root)
    assert.match(await other.tasks('start'), /下一行：Gherkin 和 DSL/)
    await other.tasks('done', ['Gherkin 和 DSL'])
    assert.deepEqual(other.rows(), [...DESIGN.map((line) => `x ${line}`), '接上資料模型和契約', LAST])
  })

  test('new specs show in git diff, even after the user unstaged them', async () => {
    const p = await project()
    await p.tasks('start')
    p.write(DATA)
    await p.tasks('done', ['資料模型'])
    assert.match(await p.git('diff', p.start(), '--', 'specs/truth/data'), /data-model\.dbml/)
    await p.git('reset', '--quiet')
    await p.tasks('start')
    assert.match(await p.git('diff', p.start(), '--', 'specs/truth/data'), /data-model\.dbml/)
  })

  test('a prototype whose pages did not change can say so', async () => {
    const p = await project({ [PAGE]: 'one', [`${PLAN}/ui/data.js`]: 'one' })
    await p.tasks('start', ['清單'])
    for (const line of [...DESIGN, '畫面：清單']) await p.tasks('done', [line])
    p.write(`${PLAN}/ui/data.js`, 'two')
    assert.match(await p.tasks('start'), /一個都沒有就寫 "沒有"/)
    assert.match(await p.tasks('start', ['沒有']), /下一行：全部檢查和 commit/)
    assert.doesNotMatch(p.read(), /畫面：沒有/)
    assert.doesNotMatch(await p.tasks('start'), /先找出雛形/, 'it is not asked again')
  })

  test('a feature taken out has a line, so its program goes too', async () => {
    const p = await finished()
    await p.tasks('redo', ['Gherkin 和 DSL'], '使用者拿掉新增')
    rmSync(join(p.root, feature('core')))
    await p.tasks('done', ['Gherkin 和 DSL'])
    assert.deepEqual(p.under('core/todos/todo-creation'), ['[ ] Gherkin 改了：拿掉「標題最多 100 字」'])
  })

  test('a feature is told what changed in its own Gherkin, not in the others', async () => {
    const p = await finished()
    const open = (name: string): string[] => p.under(name).filter((line) => !line.startsWith('[x]'))
    await p.tasks('redo', ['Gherkin 和 DSL'], '少了完成')
    p.write(feature('core', 'todo-completion'), gherkin('打勾就算完成'))
    await p.tasks('done', ['Gherkin 和 DSL'])
    for (const line of ['core 的測試', '審 core 的測試', 'core/todos/todo-completion']) await p.tasks('done', [line])

    await p.tasks('redo', ['Gherkin 和 DSL'], '標題改成 50 字\n做完的不能再改')
    p.write(feature('core'), gherkin('標題最多 50 字'))
    p.write(feature('core', 'todo-completion'), gherkin('打勾就算完成', '做完的不能再改'))
    await p.tasks('done', ['Gherkin 和 DSL'])
    assert.deepEqual(open('core/todos/todo-creation'), ['[ ] Gherkin 改了：加上「標題最多 50 字」、拿掉「標題最多 100 字」'])
    assert.deepEqual(open('core/todos/todo-completion'), ['[ ] Gherkin 改了：加上「做完的不能再改」'])
    for (const line of ['core 的測試', '審 core 的測試']) assert.deepEqual(open(line), ['[ ] 標題改成 50 字', '[ ] 做完的不能再改'])
  })

  test('a contract changed while writing code is confirmed again', async () => {
    const p = await finished()
    await p.tasks('redo', ['web/todos/todo-creation'], '少了一個欄位')
    p.write(API)
    assert.match(await p.tasks('done', ['web/todos/todo-creation']), /下一行：確認結構變更\n接著做 Phase 「確認結構變更」\n- \[ \] 少了一個欄位/)
  })

  test('what is written under a line is not copied to the lines after it that are not done yet', async () => {
    const p = await project()
    await p.tasks('start')
    await p.tasks('note', ['資料模型'], '使用者決定：舊的補成空白')
    for (const why of ['停在截止日期：還沒寫時區', '少了建立時間']) {
      await p.tasks('redo', ['資料模型'], why)
      p.write(DATA)
      await p.tasks('done', ['資料模型'])
    }
    for (const line of ['API 契約', '確認結構變更', 'Gherkin 和 DSL', '接上資料模型和契約']) assert.deepEqual(p.under(line), [])
  })

  test('what was done is not shown again, what the user decided is', async () => {
    const p = await project()
    await p.tasks('start')
    await p.tasks('redo', ['資料模型'], '停在截止日期：還沒寫時區')
    await p.tasks('note', ['資料模型'], '使用者決定：舊的補成空白')
    assert.deepEqual(p.under('資料模型'), ['[ ] 整行都要做', '[ ] 停在截止日期：還沒寫時區', '使用者決定：舊的補成空白'], 'a line not done yet is still done as a whole')
    p.write(DATA)
    await p.tasks('done', ['資料模型'])
    await p.tasks('redo', ['資料模型'], '少了建立時間')
    assert.match(await p.tasks('start'), /的「資料模型」\n- 使用者決定：舊的補成空白\n- \[ \] 少了建立時間\n$/)
  })

  test('says which file changed when a line has nothing else to give as the reason', async () => {
    const p = await finished()
    await p.tasks('redo', ['畫面：清單'], '按鈕是藍色的')
    p.write(API)
    await p.tasks('done', ['畫面：清單'])
    assert.deepEqual(p.under('確認結構變更'), [`[ ] 做「畫面：清單」時改了 ${API}`])
  })

  test('what to tell the user says what it is about, or nothing is written', async () => {
    const p = await project()
    await p.tasks('start')
    const before = p.read()
    const { code, output } = await p.run(['note', '001-todo', '資料模型', '要告訴使用者的'], '刪除：直接刪掉，因為不做復原\n空白只由 web 的測試把關\n')
    assert.equal(code, 2)
    assert.match(output, /哪件事：選了什麼和原因[^]*空白只由 web 的測試把關/)
    assert.doesNotMatch(output, /直接刪掉/)
    assert.equal(p.read(), before)
  })

  test('keeps what to know under its line, and only the latest of each thing to tell the user', async () => {
    const p = await project()
    await p.tasks('start')
    assert.equal(await p.tasks('note', ['資料模型'], '使用者決定：舊的補成空白\n'), '寫好了：資料模型\n', 'the line at work is not shown as the next one')
    assert.match(await p.tasks('start'), /下一行：資料模型\n.*\n- 使用者決定：舊的補成空白/)
    await p.tasks('note', ['要告訴使用者的'], '- 同名的待辦：可以新增\n- 標題前後的空白：去掉\n')
    await p.tasks('note', ['要告訴使用者的'], '同名的待辦：擋下來，因為清單會亂')
    assert.match(p.read(), /## 要告訴使用者的\n\n- 標題前後的空白：去掉\n- 同名的待辦：擋下來，因為清單會亂\n$/)
    assert.match(await p.tasks('done', ['資料模型']), /下一行：API 契約/)
    assert.deepEqual(p.under('資料模型'), ['使用者決定：舊的補成空白'])
  })

  test('ticking a line twice changes nothing', async () => {
    const p = await finished()
    const text = p.read()
    assert.match(await p.tasks('done', ['Gherkin 和 DSL']), /每一行都打勾了/)
    assert.equal(p.read(), text)
  })

  test('stops without touching the file when it cannot tell which line, or what to change', async () => {
    const p = await finished()
    const text = p.read()
    const fails = async (args: string[], message: RegExp): Promise<void> => {
      const { code, output } = await p.run(args)
      assert.match(output, message)
      assert.equal(code, 2)
    }
    await fails(['done', '001-todo', 'web測試'], /沒有「web測試」這一行，現在有的：\n- 資料模型/)
    await fails(['redo', '001-todo', 'web 的測試'], /要寫的字接在指令後面/)
    await fails(['redo', '001-todo'], /後面要寫是哪一行/)
    await fails(['next', '001-todo'], /用法：/)
    await fails(['start', '002-other'], /找不到 specs\/plans\/002-other\//)
    assert.match((await p.run(['redo', '001-todo', '寫測試'], '太鬆')).output, /沒有「寫測試」這種行，要寫成其中一種：\n- 雛形/)
    assert.equal(p.read(), text)
  })

  test('every line of the template leads to a skill or a Phase that is there', async () => {
    const skill = readFileSync(join(BUILD, 'SKILL.md'), 'utf8')
    const lines = readFileSync(join(BUILD, 'templates', 'tasks.md'), 'utf8').split('\n').filter((line) => line.startsWith('- [ ] '))
    assert.equal(lines.length, 13)
    for (const line of lines) {
      const [, called, phase] = / → (?:specforge:([\w-]+)|「(.+)」)$/.exec(line) ?? []
      if (called) assert.ok(existsSync(join(BUILD, '..', called, 'SKILL.md')), line)
      else assert.match(skill, new RegExp(`^## Phase \\d+ ${phase}$`, 'm'), line)
    }
  })
})

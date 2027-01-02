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
const FEATURES = 'specs/truth/features'
const BINDINGS = `${FEATURES}/bindings.yaml`
const AI = `${FEATURES}/add-todo.ai.feature`
const TECHSTACK = '| 系統有哪些端 | **`core`**（`services/core`） + **`web`**（`apps/web`） |\n'

const gherkin = (...rules: string[]): string => `Feature: x\n${rules.map((rule) => `\n  Rule: ${rule}\n    Example: x\n`).join('')}`

const DESIGN = ['資料模型', 'API 契約', '確認結構變更', '綁定']
const LAST = '全部檢查和 commit'
// What every end does once the bindings of these features are written.
const built = (...names: string[]): string[] => ['審綁定', ...['core', 'web'].flatMap((end) => [`${end} 先紅`, ...names.map((name) => `${end}/${name}`)])]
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
  p.write('specs/truth/techstack.md', TECHSTACK)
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
  const writes: Record<string, string> = { 資料模型: DATA, 'API 契約': API, 綁定: BINDINGS }
  for (let line = p.next(); line; line = p.next()) {
    if (writes[line] !== undefined) p.write(writes[line])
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
    const p = await project({ [`${PLAN}/acceptance/shared-list.feature`]: gherkin('大家看到同一份') })
    await p.tasks('start')
    p.write(DATA)
    await p.tasks('done', ['資料模型'])
    assert.deepEqual(p.rows(), ['x 資料模型', ...DESIGN.slice(1), '接上資料模型和契約', LAST])

    p.write(API)
    await p.tasks('done', ['API 契約'])
    assert.match(await p.tasks('done', ['確認結構變更']), /下一行：綁定/)
    p.write(BINDINGS)
    const before = p.read()
    const ask = /^還沒打勾，先排好這幾個 feature 的先後：add-todo、shared-list\n/
    assert.match(await p.tasks('done', ['綁定']), ask)
    assert.match(await p.tasks('done', ['綁定', 'shared-list']), ask, 'one is still missing')
    assert.equal(p.read(), before)
    await p.tasks('done', ['綁定', 'shared-list', 'add-todo'])
    assert.deepEqual(p.rows().slice(4), ['審綁定', '接上資料模型和契約', ...built('shared-list', 'add-todo').slice(1), LAST])
    assert.doesNotMatch(p.read(), /^ {2}/m, 'the first time, every line is done as a whole')
  })

  test('each feature is refactored, and the core broken on purpose, before the next one is written', async () => {
    const p = await project({ [`${PLAN}/acceptance/shared-list.feature`]: gherkin('大家看到同一份') })
    await p.tasks('start')
    for (const line of DESIGN.slice(0, 3)) await p.tasks('done', [line])
    await p.tasks('done', ['綁定', 'add-todo', 'shared-list'])
    for (const line of ['審綁定', 'core 先紅']) await p.tasks('done', [line])

    const [first, second] = ['core/add-todo', 'core/shared-list']
    assert.match(await p.tasks('done', [first]), /下一行：重構 core\/add-todo\n叫 specforge:refactor-product-code，/)
    assert.match(await p.tasks('done', [`重構 ${first}`]), /下一行：突變測試 core\/add-todo\n叫 specforge:judge-mutants，/)
    assert.match(await p.tasks('done', [`突變測試 ${first}`]), /下一行：core\/shared-list\n/)
    await p.tasks('done', [second])
    assert.deepEqual(p.rows().slice(6, 11), [`x ${first}`, `x 重構 ${first}`, `x 突變測試 ${first}`, `x ${second}`, `重構 ${second}`])

    await p.tasks('done', [`重構 ${second}`])
    await p.tasks('done', [`突變測試 ${second}`])
    await p.tasks('redo', [first], '少了一種情況')
    await p.tasks('done', [first])
    assert.equal(p.next(), `重構 ${first}`, 'changed again, so refactored again')
    assert.deepEqual(p.under(`重構 ${first}`), [], 'why it was changed is not something to refactor')
    await p.tasks('done', [`重構 ${first}`])
    assert.equal(p.next(), `突變測試 ${first}`)

    const hole = '只看未完成的，改壞了也沒有測試變紅'
    await p.tasks('redo', ['綁定', '審綁定', `突變測試 ${first}`], hole)
    for (const line of ['綁定', '審綁定']) await p.tasks('done', [line])
    assert.equal(p.next(), `突變測試 ${first}`, 'a stricter binding alone needs no new code')
    assert.deepEqual(p.under(`突變測試 ${first}`), ['[ ] 整行都要做', `[ ] ${hole}`])
  })

  test('a product that is wrong gets an example first, and again when the review sends it back', async () => {
    const p = await finished()
    const seen: (string | undefined)[] = []
    const step = (): void => void seen.push(p.next())
    assert.match(await p.tasks('start'), /每一行都打勾了/)

    const wrong = '成品不對：標題前面打了全形空白，`just dev` 跳出 "錯誤"，應該自動去掉'
    await p.tasks('redo', ['綁定', '審綁定', 'web 先紅', 'web/add-todo'], wrong)
    await p.tasks('redo', ['畫面：清單'], '修好之後，整個畫面和雛形再比一次')
    step()
    await p.tasks('done', ['綁定'])
    step()
    assert.deepEqual(p.under('審綁定'), [`[ ] ${wrong}`])

    const again = '例子只有半形空白，全形的會放過'
    await p.tasks('redo', ['綁定'], again)
    await p.tasks('done', ['審綁定'])
    step()
    p.write(BINDINGS)
    await p.tasks('done', ['綁定'])
    step()
    assert.deepEqual(p.under('審綁定'), [`[x] ${wrong}`, `[ ] ${again}`])
    assert.match(await p.tasks('done', ['審綁定']), new RegExp(`下一行：web 先紅\n接著做 Phase 「先紅」\n要跑的：just accept-red web ${p.start()}\n`))
    step()
    for (const line of ['web 先紅', 'web/add-todo', '重構 web/add-todo']) {
      await p.tasks('done', [line])
      step()
    }
    assert.deepEqual(p.under('畫面：清單'), ['[ ] 整行都要做', '[ ] 修好之後，整個畫面和雛形再比一次'])
    await p.tasks('done', ['畫面：清單'])
    step()
    assert.match(await p.tasks('done', [LAST]), /每一行都打勾了/)

    assert.deepEqual(seen, ['綁定', '審綁定', '綁定', '審綁定', 'web 先紅', 'web/add-todo', '重構 web/add-todo', '畫面：清單', LAST])
    assert.ok(p.rows().includes('x core 先紅'), 'core was never touched')
  })

  test("an example the AI adds is checked at every end, and only it has to be red again", async () => {
    const p = await finished()
    await p.tasks('redo', ['綁定'], '少了一種情況')
    p.write(AI, gherkin('標題最多 100 字'))
    await p.tasks('done', ['綁定'])
    assert.deepEqual(p.rows().filter((row) => !row.startsWith('x ')), ['審綁定', 'core 先紅', 'core/add-todo', 'web 先紅', 'web/add-todo', LAST])
    assert.deepEqual(p.under('core/add-todo'), ['[ ] add-todo.ai.feature 改了：加上「標題最多 100 字」'])
    await p.tasks('done', ['審綁定'])

    // Halfway, another example: the first one may be green by now.
    await p.tasks('done', ['core 先紅'])
    await p.tasks('redo', ['綁定'], '還少一種')
    p.write(AI, gherkin('標題最多 100 字', '標題要填'))
    await p.tasks('done', ['綁定'])
    const since = /要跑的：just accept-red core (\w{40})\n/.exec(await p.tasks('done', ['審綁定']))?.[1] ?? ''
    assert.equal(await p.git('show', `${since}:${AI}`), gherkin('標題最多 100 字').trim())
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
    await p.tasks('redo', ['審綁定'], '太鬆')
    assert.equal(p.start(), before)
    assert.match(p.read(), /還沒說過的/)
    await p.tasks('done', ['審綁定'])
    assert.deepEqual(p.rows().filter((row) => !row.startsWith('x ')), [LAST])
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
    for (const args of [['start', '001-todo'], ['redo', '001-todo', '審綁定']]) {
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
    assert.deepEqual(p.rows(), ['資料模型', 'API 契約', 'x 問沒寫到的事', '確認結構變更', '綁定', LAST])
  })

  test('a changed look goes back to no test, a changed prototype to its pages', async () => {
    const p = await project({ [PAGE]: 'one' })
    await p.tasks('start', ['清單', '設定'])
    for (const line of DESIGN) await p.tasks('done', [line])
    await p.tasks('done', ['畫面：清單'])
    p.write(ADD, 'Feature: 新增\n  - 畫面：按鈕是綠色的\n\n  Rule: 標題最多 100 字\n    Example: 100 字\n')
    await p.tasks('start')
    assert.deepEqual(p.rows(), [...DESIGN.map((line) => `x ${line}`), ...built('add-todo'), 'x 畫面：清單', '畫面：設定', LAST])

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
    for (const line of DESIGN) await p.tasks('done', [line])
    for (const line of ['審綁定', 'core 先紅', 'core/add-todo', '重構 core/add-todo', '突變測試 core/add-todo', 'web 先紅', 'web/add-todo', '重構 web/add-todo', '畫面：清單', LAST]) await p.tasks('done', [line])
    await p.git('add', '--all')
    await p.git('commit', '--quiet', '--message', 'feat: todo')

    const wrong = '成品不對：捲到最下面看不到提示，審過的是「看到錯誤提示」'
    await p.tasks('redo', ['綁定', '雛形'], wrong)
    assert.match(await p.tasks('start'), /下一行：雛形\n叫 specforge:draw-prototype，附上：specs\/plans\/001-todo\/ 的「雛形」\n- \[ \] 成品不對：.*\n$/)
    assert.deepEqual(p.under('雛形'), [`[ ] ${wrong}`], 'only what is wrong, the rest of the prototype stays')

    p.write(PAGE, 'two')
    assert.equal(await p.tasks('done', ['雛形']), AGAIN)
    assert.match(await p.tasks('start'), /^存成 commit 了：.*\n先找出雛形改到哪些畫面：看 git diff/)
    assert.match(await p.tasks('start', ['清單']), /下一行：綁定\n/)
    assert.deepEqual(p.under('畫面：清單'), ['[ ] 雛形改了'])
    assert.deepEqual(p.rows().filter((row) => !row.startsWith('x ')), ['綁定', '畫面：清單', LAST])
  })

  test('a changed binding goes back to its review, not to the features', async () => {
    const p = await finished()
    await p.tasks('redo', ['綁定'], '「清單是空的」沒寫要驗資料庫')
    p.write(BINDINGS)
    await p.tasks('done', ['綁定'])
    assert.deepEqual(p.rows().filter((row) => !row.startsWith('x ')), ['審綁定', LAST])
  })

  test('a rule that cannot be merged stops the start, and nothing is built on it', async () => {
    const p = await project({ [ADD]: 'Feature: 新增\n\n  Rule: 標題最多 50 字\n    原本：標題最多一百字\n    Example: 50 字\n' })
    const { code, output } = await p.run(['start', '001-todo'])
    assert.equal(code, 2)
    assert.match(output, /併不進 specs\/truth\/features\/，要改的是需求：\n- .*「原本：標題最多一百字」/)
    assert.equal(p.exists(), false)
  })

  // The user looks at the same git screen, so what they do there must not change what is left to do.
  test('unstaging or committing halfway does not change what is left to do', async () => {
    const halfway = await project()
    await halfway.tasks('start')
    halfway.write(DATA)
    halfway.write(API)
    for (const line of DESIGN.slice(0, 3)) await halfway.tasks('done', [line])
    halfway.write(BINDINGS)
    const lines = async (between: (p: ReturnType<typeof inside>) => unknown): Promise<string[]> => {
      const p = copyOf(halfway.root)
      await between(p)
      await p.tasks('done', ['綁定'])
      await p.tasks('done', ['審綁定'])
      await between(p)
      await p.tasks('done', ['接上資料模型和契約'])
      return p.rows()
    }
    const expected = await lines(() => {})
    assert.deepEqual(expected.slice(4), ['x 審綁定', 'x 接上資料模型和契約', ...built('add-todo').slice(1), LAST])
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
    assert.match(await other.tasks('start'), /下一行：綁定/)
    await other.tasks('done', ['綁定'])
    assert.deepEqual(other.rows(), [...DESIGN.map((line) => `x ${line}`), '審綁定', '接上資料模型和契約', ...built('add-todo').slice(1), LAST])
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
    for (const line of [...DESIGN, ...built('add-todo').flatMap((one) => (one.includes('/') ? [one, `重構 ${one}`, ...(one.startsWith('core/') ? [`突變測試 ${one}`] : [])] : [one])), '畫面：清單']) await p.tasks('done', [line])
    p.write(`${PLAN}/ui/data.js`, 'two')
    assert.match(await p.tasks('start'), /一個都沒有就寫 "沒有"/)
    assert.match(await p.tasks('start', ['沒有']), /下一行：全部檢查和 commit/)
    assert.doesNotMatch(p.read(), /畫面：沒有/)
    assert.doesNotMatch(await p.tasks('start'), /先找出雛形/, 'it is not asked again')
  })

  test('a feature taken out has a line, so its program goes too', async () => {
    const p = await finished()
    p.write('specs/plans/002-less/acceptance/global.feature', 'Feature: 全部\n  刪除：標題最多 100 字\n')
    assert.equal((await p.run(['start', '002-less'])).code, 0)
    assert.equal(existsSync(join(p.root, FEATURES, 'add-todo.feature')), false)
    for (const line of ['資料模型', 'API 契約', '確認結構變更', '綁定']) assert.equal((await p.run(['done', '002-less', line])).code, 0)
    const rows = (): string => readFileSync(join(p.root, 'specs/plans/002-less/tasks.md'), 'utf8')
    assert.match(rows(), /- \[ \] core\/add-todo\n/)
    for (const line of ['審綁定', 'core 先紅', 'core/add-todo', '重構 core/add-todo']) {
      const { code, output } = await p.run(['done', '002-less', line])
      assert.equal(code, 0, output)
    }
    assert.doesNotMatch(rows(), /突變測試 core\/add-todo/, 'no example is left to see it')
  })

  test('a feature is told what changed in its own Gherkin, not in the others', async () => {
    const p = await finished()
    const other = `${FEATURES}/todo-completion.ai.feature`
    await p.tasks('redo', ['綁定'], '少了一種')
    p.write(AI, gherkin('標題最多 50 字'))
    p.write(other, gherkin('打勾就算完成'))
    await p.tasks('done', ['綁定', 'add-todo', 'todo-completion'])
    assert.deepEqual(p.under('core/add-todo'), ['[ ] add-todo.ai.feature 改了：加上「標題最多 50 字」'])
    assert.deepEqual(p.under('core/todo-completion'), [])
    assert.deepEqual(p.under('審綁定'), ['[ ] 少了一種'])
  })

  test('a contract changed while writing code is confirmed again', async () => {
    const p = await finished()
    await p.tasks('redo', ['web/add-todo'], '少了一個欄位')
    p.write(API)
    assert.match(await p.tasks('done', ['web/add-todo']), /下一行：確認結構變更\n接著做 Phase 「確認結構變更」\n- \[ \] 少了一個欄位/)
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
    for (const line of ['API 契約', '確認結構變更', '綁定', '接上資料模型和契約']) assert.deepEqual(p.under(line), [])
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
    assert.match(await p.tasks('done', ['綁定']), /每一行都打勾了/)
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
    await fails(['redo', '001-todo', '審綁定'], /要寫的字接在指令後面/)
    await fails(['redo', '001-todo'], /後面要寫是哪一行/)
    await fails(['next', '001-todo'], /用法：/)
    await fails(['start', '002-other'], /找不到 specs\/plans\/002-other\//)
    assert.match((await p.run(['redo', '001-todo', '寫測試'], '太鬆')).output, /沒有「寫測試」這種行，要寫成其中一種：\n- 雛形/)
    assert.equal(p.read(), text)
  })

  test('every line of the template leads to a skill or a Phase that is there', async () => {
    const skill = readFileSync(join(BUILD, 'SKILL.md'), 'utf8')
    const lines = readFileSync(join(BUILD, 'templates', 'tasks.md'), 'utf8').split('\n').filter((line) => line.startsWith('- [ ] '))
    assert.equal(lines.length, 14)
    for (const line of lines) {
      const [, called, phase] = / → (?:specforge:([\w-]+)|「(.+)」)$/.exec(line) ?? []
      if (called) assert.ok(existsSync(join(BUILD, '..', called, 'SKILL.md')), line)
      else assert.match(skill, new RegExp(`^## Phase \\d+ ${phase}$`, 'm'), line)
    }
  })
})

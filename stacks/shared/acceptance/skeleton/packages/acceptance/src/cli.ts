import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { createServer } from 'node:net'
import { basename, join } from 'node:path'
import { Client } from 'pg'
import { actions } from '../actions.ts'
import { openApi } from './api.ts'
import { type Bindings, readBindings } from './bindings.ts'
import { openDatabase } from './database.ts'
import type { End } from './expected.ts'
import { type Example, examplesIn, readExamples } from './features.ts'
import { openGate } from './gate.ts'
import { isLate, leaveNotRun, mutate } from './mutate.ts'
import { planOf, type Scenario } from './plan.ts'
import { problemsIn } from './precheck.ts'
import { type Result, runExamples } from './run.ts'
import { readContract, readPrototype, readTables } from './sources.ts'
import { openMeter } from './speed.ts'

// Runs the reviewed Gherkin against one end, from outside it: just accept <core|web> [feature…].
// `check` only looks for what is wrong before anything starts. `red` runs the examples that are new or
// changed since a commit, before the product is built: each must be red because the product does not do it yet.
// `mutate` breaks the core's code in one place at a time and tells where no example turns red; `mutant`
// is one such run, on the broken copy of the core in the current folder.

const ROOT = join(import.meta.dirname, '..', '..', '..')
const at = (path: string): string => join(ROOT, path)
const FEATURES = 'specs/truth/features'
const TIME_ZONE = '{{BUSINESS_TIME_ZONE}}'
// The project's test database (compose.yaml).
const DATABASE = 'postgres://postgres:dev-only-postgres-password@127.0.0.1:5433'
const ENDS: readonly End[] = ['core', 'web']
const START_SECONDS = 180

const say = (text: string): void => {
  process.stdout.write(`${text}\n`)
}

const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      server.close(() =>
        resolve(typeof address === 'object' && address !== null ? address.port : 0),
      )
    })
  })

type Server = { readonly process: ChildProcess; readonly output: () => string }

const start = (command: string, env: Readonly<Record<string, string>>, cwd = ROOT): Server => {
  const child = spawn(command, {
    cwd,
    shell: true,
    env: { ...process.env, ...env },
    detached: process.platform !== 'win32',
  })
  let output = ''
  const keep = (chunk: Buffer): void => {
    output = `${output}${chunk.toString()}`.slice(-20_000)
  }
  child.stdout.on('data', keep)
  child.stderr.on('data', keep)
  return { process: child, output: () => output }
}

// It and everything it started.
const stop = ({ process: child }: Server): void => {
  if (child.pid === undefined || child.exitCode !== null) return
  if (process.platform === 'win32')
    spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' })
  else process.kill(-child.pid, 'SIGTERM')
}

const answers = async (url: string): Promise<boolean> => {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(20_000) })).ok
  } catch {
    return false
  }
}

const waitFor = async (server: Server, url: string, what: string): Promise<void> => {
  const end = Date.now() + START_SECONDS * 1000
  while (!(await answers(url))) {
    if (server.process.exitCode !== null || Date.now() > end)
      throw new Error(`環境沒起來：${what}\n${server.output()}`)
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
}

const compose = (...args: readonly string[]): string => {
  const { status, stdout, stderr } = spawnSync('docker', ['compose', ...args], {
    cwd: ROOT,
    encoding: 'utf8',
  })
  if (status !== 0) throw new Error(`環境沒起來：docker compose ${args.join(' ')}\n${stderr}`)
  return stdout
}
// Every project's uses the same port, so one this run started is taken down again.
const withDatabase = async <T>(work: () => Promise<T>): Promise<T> => {
  const isUp = compose('ps', '--status', 'running', '--quiet', 'db-test').trim() !== ''
  if (!isUp) compose('up', '--detach', '--wait', 'db-test')
  try {
    return await work()
  } finally {
    if (!isUp) compose('rm', '--stop', '--force', 'db-test')
  }
}

const administer = async (sql: string): Promise<void> => {
  const client = new Client({ connectionString: `${DATABASE}/postgres` })
  await client.connect()
  try {
    await client.query(sql)
  } finally {
    await client.end()
  }
}

const report = ({ count, checks, skipped, failures }: Result, milliseconds: number): void => {
  for (const one of skipped) say(`不用跑：${one}`)
  for (const { name, kind, message } of failures) say(`紅［${kind}］${name}\n  ${message}`)
  const seconds = (milliseconds / 1000).toFixed(1)
  say(
    failures.length === 0
      ? `${count} 個例子全過，做了 ${checks} 個檢查，${seconds} 秒`
      : `${count} 個例子，${failures.length} 個紅，${seconds} 秒`,
  )
}

const readSources = () => ({
  contract: readContract(at('packages/contracts/dist/openapi.json')),
  tables: readTables(at('specs/truth/data/data-model.dbml')),
  prototype: readPrototype(at('specs/plans')),
})

const runEnd = async (
  end: End,
  chosen: readonly Scenario[],
  isWhole: boolean,
  isMutant = false,
): Promise<Result> => {
  const bindings = readBindings(at(`${FEATURES}/bindings.yaml`))
  const { contract, tables, prototype } = readSources()
  const name = `acceptance_${randomBytes(4).toString('hex')}`
  const servers: Server[] = []
  await administer(`CREATE DATABASE ${name}`)
  try {
    const [apiPort, clockPort, webPort] = [await freePort(), await freePort(), await freePort()]
    const api = `http://127.0.0.1:${apiPort}`
    const web = `http://localhost:${webPort}`
    const core = start(
      process.env['ACCEPTANCE_CORE'] ?? '',
      {
        ACCEPTANCE_DATABASE: `${DATABASE}/${name}`,
        ACCEPTANCE_PORT: String(apiPort),
        ACCEPTANCE_CLOCK_PORT: String(clockPort),
        ACCEPTANCE_WEB_ORIGIN: web,
        TZ: 'UTC',
      },
      isMutant ? process.cwd() : ROOT,
    )
    servers.push(core)
    const gate = end === 'web' ? await openGate(api) : undefined
    const page =
      gate !== undefined
        ? start(process.env['ACCEPTANCE_WEB'] ?? '', {
            ACCEPTANCE_API: api,
            ACCEPTANCE_GATE: gate.url,
            ACCEPTANCE_PORT: String(webPort),
            TZ: 'UTC',
          })
        : undefined
    if (page !== undefined) servers.push(page)
    await waitFor(core, `${api}/health`, 'core')
    if (page !== undefined) await waitFor(page, web, 'web')

    const setClock = async (now: string): Promise<void> => {
      const answer = await fetch(`http://127.0.0.1:${clockPort}/?now=${encodeURIComponent(now)}`, {
        method: 'POST',
      })
      if (!answer.ok) throw new Error(`時鐘設定不了：${answer.status}`)
    }
    const database = await openDatabase(`${DATABASE}/${name}`, contract, tables)
    const driver =
      gate === undefined
        ? openApi(api, contract, database, await openMeter(DATABASE, name))
        : // Only here: loading it takes longer than a feature's examples on the core.
          await (await import('./browser.ts')).openBrowser({
            web,
            api,
            gate,
            start: bindings.start,
            contract,
            prototype,
            shots: at('packages/acceptance/shots'),
          })
    try {
      const began = Date.now()
      const result = await runExamples({
        end,
        scenarios: chosen,
        database,
        driver,
        setClock,
        timeZone: TIME_ZONE,
        isWhole,
        isOneEnough: isMutant,
      })
      report(result, Date.now() - began)
      for (const note of driver.notes()) say(note)
      return result
    } finally {
      await driver.close()
      await gate?.close()
      await database.close()
    }
  } finally {
    for (const server of servers) stop(server)
    await administer(`DROP DATABASE ${name} WITH (FORCE)`)
  }
}

const git = (...args: readonly string[]): string => {
  const { status, stdout, stderr } = spawnSync('git', ['-c', 'core.quotePath=false', ...args], {
    cwd: ROOT,
    encoding: 'utf8',
  })
  if (status !== 0) throw new Error(`git ${args.join(' ')} 沒跑成功：${stderr}`)
  return stdout
}

const examplesAt = (commit: string): readonly Example[] =>
  git('ls-tree', '--name-only', commit, `${FEATURES}/`)
    .split('\n')
    .filter((path) => path.endsWith('.feature'))
    .flatMap((path) => examplesIn(basename(path), git('show', `${commit}:${path}`)))

// Each new or changed example must be red, and only because the product does not do it yet. One that is
// green already needs its reason in the bindings, which review-bindings judges.
const checkRed = async (
  end: End,
  since: string,
  bindings: Bindings,
  scenarios: readonly Scenario[],
): Promise<number> => {
  const before = new Set(examplesAt(since).map((example) => JSON.stringify(example)))
  const isNew = new Set(
    readExamples(at(FEATURES))
      .filter((example) => !before.has(JSON.stringify(example)))
      .map((example) => example.name),
  )
  const chosen = scenarios.filter((scenario) => isNew.has(scenario.name))
  const said = new Set(
    (bindings.green ?? []).filter((one) => one.end === end).map((one) => one.example),
  )
  if (chosen.length === 0) {
    say('這一輪沒有新增或改過的例子')
    return 0
  }
  const { failures, skipped } = await withDatabase(() => runEnd(end, chosen, false))
  const wrong = failures.filter(({ kind }) => kind !== '產品沒做到')
  const red = new Set(failures.map(({ name }) => name))
  const isSkipped = (name: string): boolean => skipped.some((one) => one.startsWith(`${name}（`))
  const names = chosen.map(({ name }) => name).filter((name) => !isSkipped(name))
  const green = names.filter((name) => !red.has(name) && !said.has(name))
  const wronglySaid = names.filter((name) => red.has(name) && said.has(name))
  const rightlySaid = names.filter((name) => said.has(name))
  if (wrong.length + green.length + wronglySaid.length === 0) {
    say(
      `先紅通過：${red.size} 個因為產品還沒做到而紅，${rightlySaid.length} 個寫明了為什麼本來就過`,
    )
    return 0
  }
  say(
    [
      '先紅沒過：',
      ...wrong.map(({ name, kind }) => `- 紅的原因不是產品還沒做到，是${kind}：${name}`),
      ...green.map(
        (name) => `- 還沒做就過了：${name}。綁定驗得太鬆就改，本來就做到的在 green 寫原因`,
      ),
      ...wronglySaid.map((name) => `- green 說本來就過，其實是紅的，刪掉那一筆：${name}`),
    ].join('\n'),
  )
  return 1
}

// Whether an example sees that this core is broken. A port taken or a connection lost is no reason to
// say so: only what the product does is, or a core that does not start twice.
const isSeen = async (chosen: readonly Scenario[]): Promise<boolean> => {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const { failures } = await runEnd('core', chosen, false, true)
      if (failures.length === 0) return false
      if (failures.some(({ kind }) => kind === '產品沒做到')) return true
    } catch {
      // Tried again below.
    }
  }
  try {
    await administer('SELECT 1')
    return true
  } catch {
    leaveNotRun()
    return false
  }
}

const USAGE =
  '用法：just accept <core|web|check> [功能的檔名…]，just accept-red <core|web> <起點>，或 just mutate <起點> <功能的檔名> <這個功能的檔案…>'

const main = async (): Promise<number> => {
  const [first = '', ...rest] = process.argv.slice(2)
  if (first === 'mutant' && isLate()) {
    leaveNotRun()
    return 0
  }
  const isRed = first === 'red'
  const named = isRed ? rest[0] : first
  const end = first === 'mutate' || first === 'mutant' ? 'core' : named
  if (
    (end !== 'core' && end !== 'web' && (isRed || end !== 'check')) ||
    (isRed && rest.length !== 2) ||
    (first === 'mutate' && rest.length < 3)
  ) {
    say(USAGE)
    return 2
  }
  // A new product has no feature yet.
  if (!existsSync(at(`${FEATURES}/bindings.yaml`)) && readExamples(at(FEATURES)).length === 0) {
    say('還沒有任何功能，沒有例子要跑')
    return 0
  }
  const bindings = readBindings(at(`${FEATURES}/bindings.yaml`))
  const { scenarios, problems } = planOf(bindings, readExamples(at(FEATURES)), TIME_ZONE)
  const wrong = [
    ...problems,
    ...problemsIn(scenarios, { ...readSources(), actions: new Set(Object.keys(actions)) }, ENDS),
  ]
  if (wrong.length > 0) {
    say(`還沒跑，先改好這 ${wrong.length} 個問題：\n${wrong.map((one) => `- ${one}`).join('\n')}`)
    return 2
  }
  if (end === 'check') {
    say(`通過：${scenarios.length} 個例子的每一句都有綁定，綁定寫的名稱都有`)
    return 0
  }
  if (isRed) return checkRed(end, rest[1] ?? '', bindings, scenarios)

  const features = first === 'mutate' ? rest.slice(1, 2) : rest
  const known = new Set(scenarios.map((scenario) => scenario.feature))
  const unknown = features.filter((feature) => !known.has(feature))
  if (unknown.length > 0) {
    say(`沒有功能 ${unknown.join('、')}，現在有的：${[...known].join('、')}`)
    return 2
  }
  const isWhole = features.length === 0
  const chosen = scenarios.filter(({ feature }) => isWhole || features.includes(feature))
  if (first === 'mutant') return (await isSeen(chosen)) ? 1 : 0
  if (first === 'mutate') {
    const [since = '', feature = '', ...files] = rest
    return withDatabase(async () => {
      const { failures } = await runEnd(end, chosen, isWhole)
      if (failures.length > 0) {
        say('例子要先全過，才做突變測試')
        return 2
      }
      const test = [join(import.meta.dirname, 'cli.ts'), 'mutant', feature]
      return mutate({ root: ROOT, git, say, since, feature, files, test })
    })
  }
  const { failures } = await withDatabase(() => runEnd(end, chosen, isWhole))
  return failures.length === 0 ? 0 : 1
}

process.exitCode = await main()

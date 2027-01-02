// The maintainer's real run (not shipped in product projects): for every core, new-project builds a
// fresh project (each other end takes its only stack) and runs every check, and its first commit
// must hold exactly the files new-project wrote plus the lockfile. Then the probe (scripts/probe/)
// goes in with its migration and a commit, the project's own `just check` must pass and leave git
// clean, the code written wrong on purpose (scripts/bad-code/) must be caught, the sample feature got
// wrong on purpose (scripts/acceptance/) must be red, `just mutate` must tell where a looser test no
// longer sees the core broken, and the core that
// `just core-for-tests` starts must answer each of the probe's cases, and random requests made from
// the contract (scripts/probe/fuzz.ts), as the contract says, and refuse the attacks
// (scripts/probe/attack.ts). Docker is
// cleared after each project, and only each core's newest project is kept. The templates are sound
// when this is all green.
//
//   node scripts/real-run.ts [--core <id>]

import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assemble, deriveNames, filesUnder, fill, LONGEST_NAME, projectValues, STACKS, sourcesOf } from '../skills/new-project/scripts/new-project.ts'
import { loadShared, loadStacks, type Module, type Stack } from '../stacks/registry.ts'
import { mutationMissed, wrongMissed } from './acceptance/acceptance.ts'
import { badCodeMissed } from './bad-code/bad-code.ts'
import { fuzz } from './probe/fuzz.ts'
import { tokenFor } from './probe/token.ts'
import { runAttacks } from './probe/attack.ts'
import { addProbe, type Database, limitOf, runProbe } from './probe/probe.ts'
import { runWebProbe } from './probe/web.ts'

const NEW_PROJECT = fileURLToPath(new URL('../skills/new-project/scripts/new-project.ts', import.meta.url))
// Windows stops at 260 characters, and the deepest file in node_modules is already over 200 inside
// the project: the projects go in a short directory under short names (d21, h16).
const ROOT = join(tmpdir(), 'sfr')
// Written by the install, not by new-project.
const LOCKFILE = 'pnpm-lock.yaml'
// Where `just core-for-tests` serves (registry.ts, TestServer).
const CORE = 'http://localhost:5100'
// dotnet run may build first.
const START_SECONDS = 180

// The name after the highest <prefix><n> among entries, ignoring case, as Windows does.
export const nextName = (entries: readonly string[], prefix: string): string => {
  const pattern = new RegExp(`^${prefix}(\\d+)$`, 'i')
  const numbers = entries.map((entry) => Number(pattern.exec(entry)?.[1] ?? 0))
  return `${prefix}${Math.max(0, ...numbers) + 1}`
}

// The cores whose first letter an earlier core already has: a project is named by that letter, so
// one core's run would delete the other's projects (olderRuns).
export const sharedLetters = (ids: readonly string[]): readonly string[] =>
  ids.filter((id, i) => ids.findIndex((other) => other.slice(0, 1).toLowerCase() === id.slice(0, 1).toLowerCase()) !== i)

// A core's earlier projects and their logs, all but the one to keep.
export const olderRuns = (entries: readonly string[], prefix: string, keep: string): readonly string[] => {
  const pattern = new RegExp(`^${prefix}\\d+(\\.log)?$`, 'i')
  const kept = [keep, `${keep}.log`].map((name) => name.toLowerCase())
  return entries.filter((entry) => pattern.test(entry) && !kept.includes(entry.toLowerCase()))
}

// What the first commit holds beyond the files new-project wrote (a check's output that .gitignore
// misses lands in every new project), and the files new-project wrote that it lacks (ignored by
// mistake, so a clone would not have them).
export const commitMismatch = (
  tracked: readonly string[],
  written: readonly string[],
): { readonly extra: readonly string[]; readonly missing: readonly string[] } => ({
  extra: tracked.filter((path) => path !== LOCKFILE && !written.includes(path)),
  missing: written.filter((path) => !tracked.includes(path)),
})

type Step = { readonly ok: boolean; readonly stdout: string }

// Runs one command; the command and all its output go to the log. A caller that shows the output
// appends 2>&1, so stderr stays in the order it was written instead of after all of stdout.
const run = (command: string, cwd: string, log: string): Step => {
  appendFileSync(log, `\n$ ${command}\n`)
  const result = spawnSync(command, { cwd, shell: true, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  appendFileSync(log, `${result.stdout ?? ''}${result.stderr ?? ''}`)
  return { ok: result.status === 0, stdout: result.stdout ?? '' }
}

const linesOf = (text: string): readonly string[] =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')

const failure = (step: string, output: string): string => {
  console.log(`  ✘ ${step}，最後 40 行：\n${output.trimEnd().split('\n').slice(-40).join('\n')}`)
  return step
}

// The files new-project wrote for this core, '/'-separated as git lists them: the same assembly
// new-project made.
const writtenBy = (shared: readonly Module[], all: readonly Stack[], core: Stack, title: string, dir: string): readonly string[] => {
  const stacks = [core, ...all.filter((s) => s.end !== core.end)]
  const { verbatim, outputs } = assemble(shared, stacks, sourcesOf(shared, all), deriveNames(title), dir)
  return [...verbatim.map((c) => c.to), ...outputs.map((o) => o.path)].map((path) => relative(dir, path).replaceAll('\\', '/'))
}

// The files whose layout the lint would change in a project of a very short or the longest name: this run's
// own name is of one length. The project lends its Biome; nothing is written in it.
const misformatted = (shared: readonly Module[], all: readonly Stack[], core: Stack, project: string, log: string): readonly string[] => {
  const stacks = [core, ...all.filter((s) => s.end !== core.end)]
  return ['ab', 'z'.repeat(LONGEST_NAME)].flatMap((name) => {
    const dir = join(ROOT, 'names')
    rmSync(dir, { recursive: true, force: true })
    const { verbatim, outputs } = assemble(shared, stacks, sourcesOf(shared, all), deriveNames(name), dir)
    for (const path of [...verbatim.map((c) => c.to), ...outputs.map((o) => o.path)]) mkdirSync(dirname(path), { recursive: true })
    for (const { from, to } of verbatim) copyFileSync(from, to)
    for (const { path, text } of outputs) writeFileSync(path, text)
    const linted = filesUnder(dir).filter((path) => path.endsWith('/biome.json')).map((path) => dirname(path))
    const { ok, stdout } = run(`"${join(project, 'packages/shared/node_modules/.bin/biome')}" check --linter-enabled=false ${linted.join(' ')} 2>&1`, dir, log)
    rmSync(dir, { recursive: true, force: true })
    return ok ? [] : [`專案名稱是 ${name}：${stdout}`]
  })
}

// The probe's files: each end's own (stacks/<end>/<id>/probe/, laid out as its slot), filled in as
// new-project fills a skeleton, and the sample feature the acceptance tests run on it.
const probeFiles = (stacks: readonly Stack[], title: string): readonly (readonly [string, string])[] => {
  const values = projectValues(deriveNames(title))
  const sample = join(import.meta.dirname, 'acceptance', 'project')
  return [
    ...stacks.flatMap((stack) => {
      const from = join(dirname(stack.skeleton), 'probe')
      return filesUnder(from).map((path): readonly [string, string] => [`${stack.slot}/${path}`, fill(readFileSync(join(from, path), 'utf8'), values)])
    }),
    ...filesUnder(sample).map((path): readonly [string, string] => [path, readFileSync(join(sample, path), 'utf8')]),
  ]
}

const answers = async (url: string): Promise<boolean> => {
  try {
    return (await fetch(url, { signal: AbortSignal.timeout(2000) })).ok
  } catch {
    return false
  }
}

// Stops the server and everything it started (just, then dotnet or node).
const stop = (server: ChildProcess): void => {
  if (server.pid === undefined || server.exitCode !== null) return
  if (process.platform === 'win32') spawnSync(`taskkill /pid ${server.pid} /t /f`, { shell: true, stdio: 'ignore' })
  else process.kill(-server.pid, 'SIGTERM')
}

// Starts the core as the web tests do, sends the probe's cases and the random requests, and stops it.
const probeCore = async (dir: string, log: string): Promise<string | undefined> => {
  if (await answers(`${CORE}/health`)) return failure(`${CORE} 已經有服務在跑，先停掉它`, '')
  // The page sizes the lists answer with, as the project's contract sets them; printed, not written,
  // so that the project stays clean.
  const bundle = run('pnpm exec redocly bundle specs/truth/contracts/openapi.yaml --dereferenced --ext json', dir, log)
  if (!bundle.ok) return failure('契約打包失敗', readFileSync(log, 'utf8'))
  const contract: unknown = JSON.parse(bundle.stdout)
  const limit = limitOf(contract)
  const { name: project } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { readonly name: string }
  const token = tokenFor(project)
  appendFileSync(log, '\n$ just core-for-tests\n')
  const server = spawn('just core-for-tests', { cwd: dir, shell: true, detached: process.platform !== 'win32' })
  server.stdout?.on('data', (chunk: Buffer) => appendFileSync(log, chunk))
  server.stderr?.on('data', (chunk: Buffer) => appendFileSync(log, chunk))
  try {
    const deadline = Date.now() + START_SECONDS * 1000
    while (!(await answers(`${CORE}/health`))) {
      if (server.exitCode !== null || Date.now() > deadline) {
        return failure('just core-for-tests 沒有起來', readFileSync(log, 'utf8'))
      }
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
    const database: Database = (sql) => {
      const ran = spawnSync('docker', ['compose', 'exec', '-T', 'db-test', 'sh', '-c', 'psql -U postgres -d "$POSTGRES_DB" -v ON_ERROR_STOP=1'], { cwd: dir, input: sql, encoding: 'utf8' })
      if (ran.status !== 0) throw new Error(`資料庫沒有照做：${ran.stderr}`)
    }
    const failures = await runProbe({ url: CORE, token }, limit, database)
    if (failures.length > 0) return failure(`探測有 ${failures.length} 項不對`, failures.join('\n'))
    console.log('  ✔ 探測：每一項都照契約回應')
    const broken = await runAttacks({ url: CORE, project })
    if (broken.length > 0) return failure(`攻擊有 ${broken.length} 項沒擋住`, broken.join('\n'))
    console.log('  ✔ 攻擊：偽造的登入、注入、怪的和太大的請求、別的網站，全部擋住')
    const found = await fuzz(contract, new URL(CORE).port, token, (text) => appendFileSync(log, `\n${text}`))
    if (found.length > 0) return failure('照契約的亂數測試有問題', found.join('\n'))
    console.log('  ✔ 照契約的亂數測試：沒有問題')
    const id = randomUUID()
    const name = '伺服器先取的項目'
    database(`TRUNCATE probe_items; INSERT INTO probe_items (id, name, status, quantity, points, ratio, due_date, lines, internal_note, version, created_at, updated_at) VALUES ('${id}', '${name}', 'active', 1, 1, 1, '2026-03-31', '[]', '', 1, now(), now());`)
    const wrong = await runWebProbe(dir, { id, name }, database, () => stop(server), (text) => appendFileSync(log, text))
    if (wrong.length > 0) return failure('正式建置的網頁有問題', wrong.join('\n'))
    console.log('  ✔ 正式建置的網頁：伺服器先取得到資料，找不到的回 404，表單不會弄丟或重複存，core 沒開也打得開')
    return undefined
  } finally {
    stop(server)
  }
}

// The step that failed, or undefined when all passed.
const checks = async (shared: readonly Module[], all: readonly Stack[], core: Stack, dir: string, log: string): Promise<string | undefined> => {
  const title = `Real Run ${core.id}`
  const created = run(`"${process.execPath}" "${NEW_PROJECT}" create "${title}" --core ${core.id} --dir "${dir}" 2>&1`, ROOT, log)
  for (const line of linesOf(created.stdout).filter((l) => /^[✔⚠✘]/.test(l))) console.log(`  ${line}`)
  if (!created.ok) return failure('new-project 失敗', created.stdout)
  const first = run('git status --porcelain', dir, log)
  if (!first.ok || first.stdout.trim() !== '') return failure('new-project 之後 git 不乾淨', first.stdout)
  const tracked = run('git ls-files', dir, log)
  const { extra, missing } = commitMismatch(linesOf(tracked.stdout), writtenBy(shared, all, core, title, dir))
  if (!tracked.ok || extra.length > 0 || missing.length > 0) {
    const listed = [...extra.map((path) => `多了 ${path}`), ...missing.map((path) => `少了 ${path}`)]
    return failure('第一個 commit 和 new-project 寫的檔案對不上', listed.join('\n'))
  }
  console.log('  ✔ git 乾淨，第一個 commit 只有 new-project 寫的檔案與 lockfile')
  const wrapped = misformatted(shared, all, core, dir, log)
  if (wrapped.length > 0) return failure('專案名稱很短或最長時，排版過不了 lint', wrapped.join('\n'))
  console.log('  ✔ 專案名稱很短和最長時，排版都過得了 lint')
  addProbe(dir, probeFiles([core, ...all.filter((s) => s.end !== 'core')], title))
  const migration = run('just migration AddProbeItems 2>&1', dir, log)
  if (!migration.ok) return failure('探測的 migration 失敗', migration.stdout)
  const commit = run('git add -A && git commit -q -m "test: add the real-run probe" 2>&1', dir, log)
  if (!commit.ok) return failure('探測的 commit 失敗', commit.stdout)
  console.log('  ✔ 加了探測的契約、實作與 migration')
  const check = run('just check 2>&1', dir, log)
  if (!check.ok) return failure('just check 失敗', check.stdout)
  console.log('  ✔ just check：通過')
  const missed = await badCodeMissed(dir, core.id)
  if (missed.length > 0) return failure('故意寫錯的程式沒有全部擋下', missed.join('\n'))
  console.log('  ✔ 故意寫錯的程式每一處都擋下')
  const passed = await wrongMissed(dir)
  if (passed.length > 0) return failure('故意做錯的例子沒有全部變紅', passed.join('\n'))
  console.log('  ✔ 故意做錯的例子每一種都變紅')
  const unseen = await mutationMissed(dir)
  if (unseen.length > 0) return failure('突變測試說的不對', unseen.join('\n'))
  console.log('  ✔ 突變測試：測試放鬆了就抓得到')
  const status = run('git status --porcelain', dir, log)
  if (!status.ok || status.stdout.trim() !== '') return failure('just check 之後 git 不乾淨', status.stdout)
  console.log('  ✔ git 乾淨')
  return probeCore(dir, log)
}

// A step that throws counts as failed, so Docker is still cleared and the next core still runs.
const guarded = async (step: () => Promise<string | undefined>): Promise<string | undefined> => {
  try {
    return await step()
  } catch (error) {
    return failure('real-run 本身出錯', error instanceof Error ? (error.stack ?? error.message) : String(error))
  }
}

// Every project's test database uses port 5433, so nothing may stay up for the next one.
const clearDocker = (dir: string, log: string): boolean => {
  if (!existsSync(join(dir, 'compose.yaml'))) return true
  const down = run('docker compose down 2>&1', dir, log)
  console.log(down.ok ? '  ✔ 已收掉 Docker' : '  ✘ docker compose down 失敗')
  return down.ok
}

type Outcome = { readonly id: string; readonly dir: string; readonly log: string; readonly failed?: string; readonly minutes: number }

const realRun = async (shared: readonly Module[], all: readonly Stack[], core: Stack): Promise<Outcome> => {
  const started = Date.now()
  const name = nextName(readdirSync(ROOT), core.id.slice(0, 1))
  const dir = join(ROOT, name)
  const log = join(ROOT, `${name}.log`)
  // Made here, so the name is taken even when new-project stops before writing anything.
  mkdirSync(dir)
  // Only the newest one is worth looking into; each holds a full install.
  for (const entry of olderRuns(readdirSync(ROOT), core.id.slice(0, 1), name)) {
    try {
      rmSync(join(ROOT, entry), { recursive: true, force: true, maxRetries: 3 })
    } catch (error) {
      console.log(`  ⚠ 舊的 ${entry} 沒刪掉：${error instanceof Error ? error.message : String(error)}`)
    }
  }
  console.log(`\n→ ${core.id}：${dir}（log：${log}）`)
  const failed = await guarded(() => checks(shared, all, core, dir, log))
  const cleared = clearDocker(dir, log)
  return {
    id: core.id,
    dir,
    log,
    failed: failed ?? (cleared ? undefined : 'docker compose down 失敗'),
    minutes: Math.round((Date.now() - started) / 60_000),
  }
}

const summary = (o: Outcome): string =>
  o.failed === undefined ? `✔ ${o.id}：${o.dir}（${o.minutes} 分鐘）` : `✘ ${o.id}：${o.dir}：${o.failed}（log：${o.log}）`

const main = async (): Promise<void> => {
  const [flag, only, ...rest] = process.argv.slice(2)
  const modules = await loadShared(STACKS)
  const all = await loadStacks(STACKS, modules)
  const cores = all.filter((s) => s.end === 'core')
  const chosen = flag === undefined ? cores : cores.filter((s) => s.id === only)
  if ((flag !== undefined && flag !== '--core') || rest.length > 0 || chosen.length === 0) {
    console.error(`用法：node scripts/real-run.ts [--core <${cores.map((s) => s.id).join('|')}>]`)
    process.exit(1)
  }
  const shared = sharedLetters(cores.map((s) => s.id))
  if (shared.length > 0) {
    console.error(`✘ ${shared.join('、')} 和另一個 core 的開頭字母相同：real-run 用開頭字母替專案命名，先改這裡的命名。`)
    process.exit(1)
  }
  if (spawnSync('docker info', { shell: true, stdio: 'ignore' }).status !== 0) {
    console.error('✘ Docker 沒有在執行：先啟動 Docker 再跑。')
    process.exit(1)
  }
  mkdirSync(ROOT, { recursive: true })
  const outcomes: Outcome[] = []
  for (const core of chosen) outcomes.push(await realRun(modules, all, core))
  console.log(['', '摘要：', ...outcomes.map(summary)].join('\n'))
  process.exitCode = outcomes.every((o) => o.failed === undefined) ? 0 : 1
}

if (import.meta.main) await main()

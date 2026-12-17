// The maintainer's real run (not shipped in product projects): for every core, init builds a fresh
// project (each other end takes its only stack) and runs every check. Then the project's own
// `just check` must pass and leave git clean, and init's first commit must hold exactly the files
// init wrote plus the lockfile. Docker is cleared after each project. The templates are sound when
// this is all green.
//
//   node scripts/real-run.ts [--core <id>]

import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { assemble, deriveNames, STACKS, sourcesOf } from '../skills/init/scripts/init.ts'
import { type Frame, loadFrame, loadStacks, type Stack } from '../stacks/registry.ts'

const INIT = fileURLToPath(new URL('../skills/init/scripts/init.ts', import.meta.url))
// Windows stops at 260 characters, and the deepest file in node_modules is already over 200 inside
// the project: the projects go in a short directory under short names (d21, h16).
const ROOT = join(tmpdir(), 'sfr')
// Written by the install, not by init.
const LOCKFILE = 'pnpm-lock.yaml'

// The name after the highest <prefix><n> among entries, ignoring case, as Windows does.
export const nextName = (entries: readonly string[], prefix: string): string => {
  const pattern = new RegExp(`^${prefix}(\\d+)$`, 'i')
  const numbers = entries.map((entry) => Number(pattern.exec(entry)?.[1] ?? 0))
  return `${prefix}${Math.max(0, ...numbers) + 1}`
}

// What the first commit holds beyond the files init wrote (a check's output that .gitignore misses
// lands in every new project), and the files init wrote that it lacks (ignored by mistake, so a
// clone would not have them).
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

// The files init wrote for this core, '/'-separated as git lists them: the same assembly init made.
const writtenBy = (frame: Frame, all: readonly Stack[], core: Stack, title: string, dir: string): readonly string[] => {
  const stacks = [core, ...all.filter((s) => s.end !== core.end)]
  const { verbatim, outputs } = assemble(frame, stacks, sourcesOf(frame, all), deriveNames(title), dir)
  return [...verbatim.map((c) => c.to), ...outputs.map((o) => o.path)].map((path) => relative(dir, path).replaceAll('\\', '/'))
}

// The step that failed, or undefined when all passed.
const checks = (frame: Frame, all: readonly Stack[], core: Stack, dir: string, log: string): string | undefined => {
  const title = `Real Run ${core.id}`
  const init = run(`"${process.execPath}" "${INIT}" create "${title}" --core ${core.id} --dir "${dir}" 2>&1`, ROOT, log)
  for (const line of linesOf(init.stdout).filter((l) => /^[✔⚠✘]/.test(l))) console.log(`  ${line}`)
  if (!init.ok) return failure('init 失敗', init.stdout)
  const check = run('just check 2>&1', dir, log)
  if (!check.ok) return failure('just check 失敗', check.stdout)
  console.log('  ✔ just check：通過')
  const status = run('git status --porcelain', dir, log)
  if (!status.ok || status.stdout.trim() !== '') return failure('just check 之後 git 不乾淨', status.stdout)
  const tracked = run('git ls-files', dir, log)
  const { extra, missing } = commitMismatch(linesOf(tracked.stdout), writtenBy(frame, all, core, title, dir))
  if (!tracked.ok || extra.length > 0 || missing.length > 0) {
    const listed = [...extra.map((path) => `多了 ${path}`), ...missing.map((path) => `少了 ${path}`)]
    return failure('第一個 commit 和 init 寫的檔案對不上', listed.join('\n'))
  }
  console.log('  ✔ git 乾淨，第一個 commit 只有 init 寫的檔案與 lockfile')
  return undefined
}

// A step that throws counts as failed, so Docker is still cleared and the next core still runs.
const guarded = (step: () => string | undefined): string | undefined => {
  try {
    return step()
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

const realRun = (frame: Frame, all: readonly Stack[], core: Stack): Outcome => {
  const started = Date.now()
  const name = nextName(readdirSync(ROOT), core.id.slice(0, 1))
  const dir = join(ROOT, name)
  const log = join(ROOT, `${name}.log`)
  // Made here, so the name is taken even when init stops before writing anything.
  mkdirSync(dir)
  console.log(`\n→ ${core.id}：${dir}（log：${log}）`)
  const failed = guarded(() => checks(frame, all, core, dir, log))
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
  const frame = await loadFrame(STACKS)
  const all = await loadStacks(STACKS, frame)
  const cores = all.filter((s) => s.end === 'core')
  const chosen = flag === undefined ? cores : cores.filter((s) => s.id === only)
  if ((flag !== undefined && flag !== '--core') || rest.length > 0 || chosen.length === 0) {
    console.error(`用法：node scripts/real-run.ts [--core <${cores.map((s) => s.id).join('|')}>]`)
    process.exit(1)
  }
  if (spawnSync('docker info', { shell: true, stdio: 'ignore' }).status !== 0) {
    console.error('✘ Docker 沒有在執行：先啟動 Docker 再跑。')
    process.exit(1)
  }
  mkdirSync(ROOT, { recursive: true })
  const outcomes = chosen.map((core) => realRun(frame, all, core))
  console.log(['', '摘要：', ...outcomes.map(summary)].join('\n'))
  process.exitCode = outcomes.every((o) => o.failed === undefined) ? 0 : 1
}

if (import.meta.main) await main()

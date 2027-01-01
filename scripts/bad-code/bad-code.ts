// Code written wrong on purpose, to show that the templates' checks still stop it: a rule that a tool
// silently drops (a plugin that no longer loads, a preset that changed) shows up here and nowhere else.
// A folder is laid out as the slot of its stack (shared: packages/shared), and each line to be caught names
// its rule after ✗. A line marked ✓ is right, and no TypeScript check may stop it.
// contract/ is a contract of its own, linted from the project's root.
// dotnet-architecture/ builds, and its comments name the tests that must fail, and no other may: when
// the run itself breaks, every test fails and proves nothing.
// Nor may a rule go without a sample: every message our ESLint bans and BannedSymbols.txt carry must have been
// reported, and every architecture test must have failed. ESLint's are counted over all the folders of a run:
// the bans every end shares have their samples in shared/.
//
//   node scripts/bad-code/bad-code.ts <product project> <core id>

import { execFile, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

const CORE = 'services/core'
const WEB = 'apps/web'
const SHARED = 'packages/shared'
const MARK = /✗ (\S+)/
const RIGHT = /(\/\/|#) ✓/

type Sample = { readonly path: string; readonly text: string }

// "file:line rule", as the marks and the tools' output are compared.
type Finding = string

const samplesOf = (folder: string, names: Readonly<Record<string, string>>): readonly Sample[] => {
  const root = join(import.meta.dirname, folder)
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((path) => ({
      path: relative(root, path).replaceAll('\\', '/'),
      text: Object.entries(names).reduce((text, [name, value]) => text.replaceAll(`{{${name}}}`, value), readFileSync(path, 'utf8')),
    }))
}

export const expected = (samples: readonly Sample[]): readonly Finding[] =>
  samples.flatMap(({ path, text }) =>
    text.split('\n').flatMap((line, i) => {
      const rule = MARK.exec(line)?.[1]
      return rule === undefined ? [] : [`${path}:${i + 1} ${rule}`]
    }),
  )

// What the checks stopped on the lines marked ✓.
export const wronglyStopped = (samples: readonly Sample[], found: readonly Finding[]): readonly Finding[] => {
  const right = samples.flatMap(({ path, text }) => text.split('\n').flatMap((line, i) => (RIGHT.test(line) ? [`${path}:${i + 1} `] : [])))
  return found.filter((finding) => right.some((place) => finding.startsWith(place))).map((finding) => `${finding}（不該擋）`)
}

const output = (command: string, cwd: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const child = spawn(command, { cwd, shell: true, env: { ...process.env, DOTNET_CLI_UI_LANGUAGE: 'en' } })
    const chunks: Buffer[] = []
    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk))
    child.stderr.on('data', (chunk: Buffer) => chunks.push(chunk))
    child.on('error', reject)
    child.on('close', () => resolve(Buffer.concat(chunks).toString('utf8')))
  })

type EslintMessage = { readonly line: number; readonly ruleId: string | null; readonly message: string }
type EslintFile = { readonly filePath: string; readonly messages: readonly EslintMessage[] }
type Ban = { readonly rule: string; readonly message: string }

// Every message a ban of ours carries, in the rules as ESLint works them out for each file.
const BANS = `
import { createRequire } from 'node:module'
const { ESLint } = createRequire(process.cwd() + '/package.json')('eslint')
const eslint = new ESLint()
const bans = new Map()
const collect = (rule, option) => {
  if (option === null || typeof option !== 'object') return
  if (typeof option.message === 'string') bans.set(rule + option.message, { rule, message: option.message })
  for (const inner of Object.values(option)) collect(rule, inner)
}
for (const path of process.argv.slice(1)) {
  const { rules } = await eslint.calculateConfigForFile(path)
  for (const [rule, options] of Object.entries(rules)) if (/no-restricted-/.test(rule)) collect(rule, options)
}
console.log(JSON.stringify([...bans.values()]))`

const bansOf = async (slot: string, paths: readonly string[]): Promise<readonly Ban[]> =>
  new Promise((resolve, reject) => {
    execFile(process.execPath, ['--input-type=module', '-e', BANS, ...paths], { cwd: slot, maxBuffer: 16 * 1024 * 1024 }, (error, stdout) => {
      if (error === null) resolve(JSON.parse(stdout) as readonly Ban[])
      else reject(error)
    })
  })

// The bans no sample sets off.
export const untried = (bans: readonly Ban[], messages: readonly Pick<EslintMessage, 'ruleId' | 'message'>[]): readonly string[] =>
  bans
    .filter((ban) => !messages.some(({ ruleId, message }) => ruleId === ban.rule && message.includes(ban.message)))
    .map(({ rule, message }) => `沒有樣本：${rule}「${message}」`)

type Linted = { readonly found: readonly Finding[]; readonly bans: readonly Ban[]; readonly messages: readonly EslintMessage[] }

const eslint = async (slot: string, paths: readonly string[]): Promise<Linted> => {
  const [printed, bans] = await Promise.all([output(`pnpm exec eslint ${paths.join(' ')} -f json`, slot), bansOf(slot, paths)])
  const start = printed.indexOf('[{')
  if (start === -1) throw new Error(`ESLint 沒有跑起來：\n${printed.slice(0, 2000)}`)
  const files = JSON.parse(printed.slice(start, printed.lastIndexOf(']') + 1)) as readonly EslintFile[]
  const found = files.flatMap((file) =>
    file.messages.map((m) => `${relative(slot, file.filePath).replaceAll('\\', '/')}:${m.line} ${m.ruleId ?? 'parse error'}`),
  )
  return { found, bans, messages: files.flatMap((file) => file.messages) }
}

// Only errors: biome check passes with warnings and notices.
const biome = async (slot: string, paths: readonly string[]): Promise<readonly Finding[]> =>
  [
    ...(await output(`pnpm exec biome lint ${paths.join(' ')} --reporter=github --max-diagnostics=500`, slot)).matchAll(
      /::error title=(lint\/[^,]+),file=([^,]+),line=(\d+)/g,
    ),
  ].map(([, rule, file = '', line]) => {
    const full = decodeURIComponent(file).replaceAll('\\', '/')
    return `${paths.find((path) => full.endsWith(path)) ?? full}:${line} ${rule}`
  })

const contract = async (root: string): Promise<readonly string[]> => {
  const samples = samplesOf('contract', {})
  return within(root, samples, async () => {
    const printed = await output(`pnpm exec redocly lint ${samples.map((s) => s.path).join(' ')} --format=github-actions`, root)
    const found = [...printed.matchAll(/::error title=([^,]+),file=([^,]+),line=(\d+)/g)].map(
      ([, rule, file = '', line]) => `${file.replaceAll('\\', '/')}:${line} ${rule}`,
    )
    return [...missed(expected(samples), found), ...wronglyStopped(samples, found)]
  })
}

type KnipIssue = { readonly name: string; readonly line?: number }
type KnipFile = Readonly<Record<'files' | 'exports' | 'types', readonly KnipIssue[]>> & { readonly file: string }

// What nothing outside the file uses. A file nobody uses has no line of its own: its first.
const knip = async (slot: string): Promise<readonly Finding[]> => {
  const printed = await output('pnpm exec knip --no-config-hints --reporter json', slot)
  const start = printed.indexOf('{"issues"')
  if (start === -1) throw new Error(`knip 沒有跑起來：\n${printed.slice(0, 2000)}`)
  const { issues } = JSON.parse(printed.slice(start, printed.lastIndexOf('}') + 1)) as { readonly issues: readonly KnipFile[] }
  return issues.flatMap(({ file, files, exports, types }) =>
    [...files, ...exports, ...types].map(({ line }) => `${file.replaceAll('\\', '/')}:${line ?? 1} knip`),
  )
}

// A core's own check of its routes against the contract. It names routes, not lines: red, it has caught the marked ones.
const CONTRACT_ROUTES = 'tests/support/contract-routes.ts'
const contractRoutes = async (slot: string, samples: readonly Sample[]): Promise<readonly Finding[]> => {
  if (!existsSync(join(slot, CONTRACT_ROUTES))) return []
  const printed = await output(`node ${CONTRACT_ROUTES}`, slot)
  return ['GET /bad-code/', 'ALL /bad-code/'].every((route) => printed.includes(route))
    ? expected(samples).filter((finding) => finding.endsWith(' contract-routes'))
    : []
}

const build = async (slot: string): Promise<{ readonly found: readonly Finding[]; readonly untried: readonly string[] }> => {
  const printed = await output('dotnet build Api', slot)
  const found = [...printed.matchAll(/([\w.\\/:~ -]+\.cs)\((\d+),\d+\): error (\w+):/g)].map(
    ([, path = '', line, rule]) => `${relative(slot, path.trim()).replaceAll('\\', '/')}:${line} ${rule}`,
  )
  const messages = readFileSync(join(slot, 'Api/BannedSymbols.txt'), 'utf8').split('\n').flatMap((line) => line.trim().split(';').slice(1, 2))
  return { found, untried: [...new Set(messages)].filter((message) => !printed.includes(`: ${message} `)).map((message) => `沒有樣本：RS0030「${message}」`) }
}

// The tests that failed and those that passed, as Class.Test.
const architecture = async (slot: string): Promise<{ readonly failed: readonly string[]; readonly passed: readonly string[] }> => {
  const printed = await output('dotnet test --project ArchitectureTests --output detailed', slot)
  if (!/total: [1-9]/.test(printed)) throw new Error(`架構測試沒有跑起來：\n${printed.slice(-2000)}`)
  const named = (result: string): readonly string[] =>
    [...printed.matchAll(new RegExp(`^${result} \\S*\\.(\\w+Tests\\.\\w+) \\(`, 'gm'))].map(([, name = '']) => name)
  return { failed: named('failed'), passed: named('passed') }
}

const within = async <T>(slot: string, samples: readonly Sample[], step: () => Promise<T>): Promise<T> => {
  const taken = samples.filter(({ path }) => existsSync(join(slot, path)))
  if (taken.length > 0) throw new Error(`產品專案已經有 ${taken.map((s) => s.path).join('、')}`)
  try {
    for (const { path, text } of samples) {
      mkdirSync(dirname(join(slot, path)), { recursive: true })
      writeFileSync(join(slot, path), text)
    }
    return await step()
  } finally {
    for (const { path } of samples) rmSync(join(slot, path), { force: true })
  }
}

const missed = (wanted: readonly string[], found: readonly string[]): readonly string[] => wanted.filter((one) => !found.includes(one))

// Knip and the routes are checks of an end: packages/shared has neither.
const typescript = async (folder: string, slot: string, project: string, end = true): Promise<Linted> => {
  const samples = samplesOf(folder, { PROJECT_NAME: project })
  const paths = samples.map((s) => s.path)
  return within(slot, samples, async () => {
    const [linted, ...others] = await Promise.all([
      eslint(slot, paths),
      biome(slot, paths),
      ...(end ? [knip(slot), contractRoutes(slot, samples)] : []),
    ])
    const found = [...linted.found, ...others.flat()]
    return { ...linted, found: [...missed(expected(samples), found), ...wronglyStopped(samples, found)] }
  })
}

const dotnet = async (slot: string): Promise<readonly string[]> => {
  const namespace = /<RootNamespace>(.+?)<\/RootNamespace>/.exec(readFileSync(join(slot, 'Api/Api.csproj'), 'utf8'))?.[1]
  if (namespace === undefined) throw new Error('Api.csproj 沒有 RootNamespace')
  const style = samplesOf('dotnet', { PROJECT_NAMESPACE: namespace })
  const tests = samplesOf('dotnet-architecture', { PROJECT_NAMESPACE: namespace })
  const names = tests.flatMap(({ text }) => [...text.matchAll(new RegExp(MARK, 'g'))].map(([, name = '']) => name))
  return [
    ...(await within(slot, style, async () => {
      const { found, untried: none } = await build(slot)
      return [...missed(expected(style), found), ...none]
    })),
    ...(await within(slot, tests, async () => {
      const { failed, passed } = await architecture(slot)
      const unmarked = missed(failed, names)
      if (unmarked.length > 0) throw new Error(`沒標的架構測試也紅了，結果不算數：${unmarked.join('、')}`)
      return [...missed(names, failed), ...missed(passed, names).map((name) => `沒有樣本：${name}`)]
    })),
  ]
}

// Every mistake the project's checks let through; none is a pass.
export const badCodeMissed = async (dir: string, core: string): Promise<readonly string[]> => {
  // The tools print the long form of a Windows path such as C:\PROGRA~1.
  const root = realpathSync.native(dir)
  const slot = join(root, CORE)
  const project = /"name": "@(.+?)\/shared"/.exec(readFileSync(join(root, SHARED, 'package.json'), 'utf8'))?.[1]
  if (project === undefined) throw new Error('packages/shared/package.json 沒有專案名稱')
  // Each end takes its samples back out before an error of either is thrown.
  const ends = await Promise.allSettled([
    typescript('nextjs', join(root, WEB), project),
    typescript('shared', join(root, SHARED), project, false),
    contract(root),
    core === 'dotnet' ? dotnet(slot) : typescript(core, slot, project),
  ])
  const results = ends.map((end) => {
    if (end.status === 'rejected') throw end.reason
    return end.value
  })
  const linted = results.filter((result) => 'bans' in result)
  return [
    ...results.flatMap((result) => ('bans' in result ? result.found : result)),
    ...new Set(untried(linted.flatMap(({ bans }) => bans), linted.flatMap(({ messages }) => messages))),
  ]
}

if (import.meta.main) {
  const [dir, core] = process.argv.slice(2)
  if (dir === undefined || core === undefined) throw new Error('用法：node scripts/bad-code/bad-code.ts <產品專案> <core>')
  const found = await badCodeMissed(dir, core)
  console.log(found.length === 0 ? '✔ 故意寫錯的每一處都擋下了' : `✘ 沒擋下：\n${found.join('\n')}`)
  process.exitCode = found.length === 0 ? 0 : 1
}

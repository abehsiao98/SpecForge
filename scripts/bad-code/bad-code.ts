// Code written wrong on purpose, to show that the templates' checks still stop it: a rule that a tool
// silently drops (a plugin that no longer loads, a preset that changed) shows up here and nowhere else.
// A folder is laid out as the slot of its stack (shared: packages/shared), and each line to be caught names
// its rule after ✗. A line marked ✓ is right, and no TypeScript check may stop it.
// dotnet-architecture/ builds, and its comments name the tests that must fail, and no other may: when
// the run itself breaks, every test fails and proves nothing.
//
//   node scripts/bad-code/bad-code.ts <product project> <core id>

import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'

const CORE = 'services/core'
const WEB = 'apps/web'
const SHARED = 'packages/shared'
const MARK = /✗ (\S+)/
const RIGHT = /\/\/ ✓/

type Sample = { readonly path: string; readonly text: string }

// "file:line rule", as the marks and the tools' output are compared.
type Finding = string

const samplesOf = (folder: string, namespace: string): readonly Sample[] => {
  const root = join(import.meta.dirname, folder)
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((path) => ({
      path: relative(root, path).replaceAll('\\', '/'),
      text: readFileSync(path, 'utf8').replaceAll('{{PROJECT_NAMESPACE}}', namespace),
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

type EslintFile = { readonly filePath: string; readonly messages: readonly { readonly line: number; readonly ruleId: string | null }[] }

const eslint = async (slot: string, paths: string): Promise<readonly Finding[]> => {
  const printed = await output(`pnpm exec eslint ${paths} -f json`, slot)
  const start = printed.indexOf('[{')
  if (start === -1) throw new Error(`ESLint 沒有跑起來：\n${printed.slice(0, 2000)}`)
  const files = JSON.parse(printed.slice(start, printed.lastIndexOf(']') + 1)) as readonly EslintFile[]
  return files.flatMap((file) =>
    file.messages.map((m) => `${relative(slot, file.filePath).replaceAll('\\', '/')}:${m.line} ${m.ruleId ?? 'parse error'}`),
  )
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
const contractRoutes = async (slot: string, samples: readonly Sample[]): Promise<readonly Finding[]> =>
  existsSync(join(slot, CONTRACT_ROUTES)) && (await output(`node ${CONTRACT_ROUTES}`, slot)).includes('Not in the contract: GET /bad-code/')
    ? expected(samples).filter((finding) => finding.endsWith(' contract-routes'))
    : []

const build = async (slot: string): Promise<readonly Finding[]> =>
  [...(await output('dotnet build Api', slot)).matchAll(/([\w.\\/:~ -]+\.cs)\((\d+),\d+\): error (\w+):/g)].map(
    ([, path = '', line, rule]) => `${relative(slot, path.trim()).replaceAll('\\', '/')}:${line} ${rule}`,
  )

// The tests that failed, as Class.Test.
const architecture = async (slot: string): Promise<readonly string[]> => {
  const printed = await output('dotnet test Core.slnx --filter "FullyQualifiedName~Tests.Architecture"', slot)
  if (!/(Passed|Failed)! /.test(printed)) throw new Error(`架構測試沒有跑起來：\n${printed.slice(-2000)}`)
  return [...printed.matchAll(/Failed \S*\.(\w+Tests\.\w+) \[/g)].map(([, name = '']) => name)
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
const typescript = async (folder: string, slot: string, end = true): Promise<readonly string[]> => {
  const samples = samplesOf(folder, '')
  const paths = samples.map((s) => s.path)
  return within(slot, samples, async () => {
    const found = await Promise.all([eslint(slot, paths.join(' ')), biome(slot, paths), ...(end ? [knip(slot), contractRoutes(slot, samples)] : [])])
    return [...missed(expected(samples), found.flat()), ...wronglyStopped(samples, found.flat())]
  })
}

const dotnet = async (slot: string): Promise<readonly string[]> => {
  const namespace = /<RootNamespace>(.+?)<\/RootNamespace>/.exec(readFileSync(join(slot, 'Api/Api.csproj'), 'utf8'))?.[1]
  if (namespace === undefined) throw new Error('Api.csproj 沒有 RootNamespace')
  const style = samplesOf('dotnet', namespace)
  const tests = samplesOf('dotnet-architecture', namespace)
  const names = tests.flatMap(({ text }) => [...text.matchAll(new RegExp(MARK, 'g'))].map(([, name = '']) => name))
  return [
    ...(await within(slot, style, async () => missed(expected(style), await build(slot)))),
    ...(await within(slot, tests, async () => {
      const failed = await architecture(slot)
      const unmarked = missed(failed, names)
      if (unmarked.length > 0) throw new Error(`沒標的架構測試也紅了，結果不算數：${unmarked.join('、')}`)
      return missed(names, failed)
    })),
  ]
}

// Every mistake the project's checks let through; none is a pass.
export const badCodeMissed = async (dir: string, core: string): Promise<readonly string[]> => {
  // The tools print the long form of a Windows path such as C:\PROGRA~1.
  const root = realpathSync.native(dir)
  const slot = join(root, CORE)
  // Each end takes its samples back out before an error of either is thrown.
  const ends = await Promise.allSettled([
    typescript('nextjs', join(root, WEB)),
    typescript('shared', join(root, SHARED), false),
    core === 'dotnet' ? dotnet(slot) : typescript(core, slot),
  ])
  return ends.flatMap((end) => {
    if (end.status === 'rejected') throw end.reason
    return end.value
  })
}

if (import.meta.main) {
  const [dir, core] = process.argv.slice(2)
  if (dir === undefined || core === undefined) throw new Error('用法：node scripts/bad-code/bad-code.ts <產品專案> <core>')
  const found = await badCodeMissed(dir, core)
  console.log(found.length === 0 ? '✔ 故意寫錯的每一處都擋下了' : `✘ 沒擋下：\n${found.join('\n')}`)
  process.exitCode = found.length === 0 ? 0 : 1
}

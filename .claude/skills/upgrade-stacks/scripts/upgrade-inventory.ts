// The inventory of the upgrade-stacks skill: puts every version stacks/ writes in throwaway projects and
// asks pnpm and dotnet themselves what is newer or no longer kept up. It reads stacks/ itself, so it
// needs no built project. Docker images and the tools of the computer are only listed.
//
//   node .claude/skills/upgrade-stacks/scripts/upgrade-inventory.ts
//
// What to upgrade is the user's decision, and the edits are the skill's.

import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { IMAGE as FUZZ_IMAGE } from '../../../../scripts/probe/fuzz.ts'
import { filesUnder, STACKS } from '../../../../skills/new-project/scripts/new-project.ts'
import { loadShared, loadStacks, type Module, type Spec, type Stack } from '../../../../stacks/registry.ts'
import { catalogSpecs } from '../../../../stacks/shared/project/npm.ts'

export type Pin = { readonly ecosystem: string; readonly name: string; readonly version: string }
// What is newest, where that is not the version in use, and what the registry says of one it no longer keeps up.
export type Found = { readonly name: string; readonly latest?: string; readonly retired?: string }

// ── What stacks/ writes ────────────────────────────────────────────────────────────────────────

type VersionFile = { readonly ecosystem: string; readonly read: (text: string) => readonly Spec[] }

// The tests check that these find all that new-project's own readers find.
const VERSION_FILES: Readonly<Record<string, VersionFile>> = {
  'Directory.Packages.props': {
    ecosystem: 'nuget',
    read: (text) =>
      [...text.matchAll(/<PackageVersion\s+Include="([^"]+)"\s+Version="([^"]+)"/g)].map(([, name = '', version = '']) => [name, version]),
  },
  'dotnet-tools.json': {
    ecosystem: 'nuget',
    read: (text) =>
      Object.entries((JSON.parse(text) as { tools: Record<string, { version: string }> }).tools).map(([name, { version }]) => [name, version]),
  },
  'compose.yaml': {
    ecosystem: 'docker',
    read: (text) => [...text.matchAll(/^\s*image:\s*["']?([^\s:"'#]+):([^\s"'#]+)/gm)].map(([, name = '', tag = '']) => [name, tag]),
  },
}

const projectFiles = (modules: readonly Module[], stacks: readonly Stack[]): readonly string[] => {
  const ignore = modules.flatMap((m) => m.ignore ?? [])
  const under = (dir: string, more: readonly string[] = []): readonly string[] => filesUnder(dir, [...ignore, ...more]).map((path) => join(dir, path))
  return [...modules.flatMap((m) => under(m.skeleton)), ...stacks.flatMap((s) => [...under(s.skeleton, s.ignore), ...under(s.root)])]
}

export const pinned = (modules: readonly Module[], stacks: readonly Stack[]): readonly Pin[] => {
  const pins = [
    ...[...modules, ...stacks].flatMap(({ fills }) =>
      catalogSpecs(`catalog:\n${(fills?.['CATALOG'] ?? '').replace(/^/gm, '  ')}`).map(([name, version]) => ({ ecosystem: 'npm', name, version })),
    ),
    ...projectFiles(modules, stacks).flatMap((file) => {
      const kind = VERSION_FILES[basename(file)]
      return kind === undefined ? [] : kind.read(readFileSync(file, 'utf8')).map(([name, version]) => ({ ecosystem: kind.ecosystem, name, version }))
    }),
  ]
  return [...new Map(pins.map((pin) => [Object.values(pin).join(' '), pin])).values()]
}

// The versions forced on what a package brings along, for a leak it has not fixed itself. Nothing else asks for newer ones.
export const overridesOf = (modules: readonly Module[], stacks: readonly Stack[]): readonly string[] =>
  [...modules, ...stacks].flatMap(({ fills }) => (fills?.['OVERRIDES'] ?? '').split('\n').filter((line) => line !== ''))

type PackageJson = {
  readonly engines?: Readonly<Record<string, string>>
  readonly devEngines?: Readonly<Record<string, { readonly name: string; readonly version?: string }>>
}
const TOOL_FILES: Readonly<Record<string, (text: string) => readonly Spec[]>> = {
  'package.json': (text) => {
    const { engines = {}, devEngines = {} } = JSON.parse(text) as PackageJson
    return [...Object.entries(engines), ...Object.values(devEngines).map(({ name, version = '' }): Spec => [name, version])]
  },
  'global.json': (text) => [['.NET SDK', (JSON.parse(text) as { sdk: { version: string } }).sdk.version]],
}

// What the user installs: the least version new-project accepts, and what a project then asks for
// itself.
export const toolsOf = (modules: readonly Module[], stacks: readonly Stack[]): readonly string[] => [
  ...[...modules.flatMap((m) => m.tools ?? []), ...stacks.flatMap((s) => s.tools)].map(
    ({ label, min, major }) => `${label}：${major !== undefined ? `${major}.x` : min !== undefined ? `>= ${min}` : '沒有寫下限'}`,
  ),
  ...projectFiles(modules, stacks).flatMap((file) =>
    (TOOL_FILES[basename(file)]?.(readFileSync(file, 'utf8')) ?? []).map(([name, version]) => `${name}（${basename(file)}）：${version}`),
  ),
]

// ── What the registries have ───────────────────────────────────────────────────────────────────

// pnpm prints its warnings before the JSON.
const jsonIn = (text: string): string | undefined => /^\{[\s\S]*\}/m.exec(text)?.[0]

const run = (command: string, cwd: string): Promise<string> =>
  new Promise((resolve, reject) => {
    execFile(command, { cwd, shell: true, maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
      // pnpm outdated ends with 1 when something is.
      if (error !== null && jsonIn(stdout) === undefined) reject(new Error(`${command}：${stderr}${stdout}`))
      else resolve(jsonIn(stdout) ?? '')
    })
  })

type Outdated = Readonly<Record<string, { readonly latest: string; readonly wanted: string; readonly isDeprecated: boolean }>>
export const readPnpm = (json: string): readonly Found[] =>
  Object.entries(JSON.parse(json) as Outdated).map(([name, { latest, wanted, isDeprecated }]) => ({
    name,
    ...(latest === wanted ? {} : { latest }),
    ...(isDeprecated ? { retired: '不再維護' } : {}),
  }))

type Listed = {
  readonly id: string
  readonly latestVersion?: string
  readonly deprecationReasons?: readonly string[]
  readonly alternativePackage?: { readonly id: string }
}
type DotnetList = { readonly projects: readonly { readonly frameworks?: readonly { readonly topLevelPackages?: readonly Listed[] }[] }[] }
export const readDotnet = (json: string): readonly Found[] =>
  (JSON.parse(json) as DotnetList).projects
    .flatMap(({ frameworks = [] }) => frameworks.flatMap(({ topLevelPackages = [] }) => topLevelPackages))
    .map(({ id, latestVersion, deprecationReasons, alternativePackage }) => ({
      name: id,
      ...(latestVersion === undefined ? {} : { latest: latestVersion }),
      ...(deprecationReasons === undefined
        ? {}
        : { retired: `${deprecationReasons.join('、')}${alternativePackage === undefined ? '' : `（改用 ${alternativePackage.id}）`}` }),
    }))

const askPnpm = async (dir: string, pins: readonly Pin[]): Promise<readonly Found[]> => {
  const dependencies = Object.fromEntries(pins.map(({ name, version }) => [name, version]))
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'inventory', private: true, dependencies }))
  // The same age the project asks of a version, so that nothing is listed that it would refuse.
  writeFileSync(join(dir, 'pnpm-workspace.yaml'), 'minimumReleaseAge: 1440\nstrictPeerDependencies: false\n')
  await run('pnpm install --lockfile-only', dir)
  return readPnpm(await run('pnpm outdated --format json', dir))
}

const EF_TOOL = 'dotnet-ef'
const EF_PACKAGE = 'Microsoft.EntityFrameworkCore.Design'
const askDotnet = async (dir: string, pins: readonly Pin[], framework: string): Promise<readonly Found[]> => {
  // A tool is no package a project can refer to; this one is released together with EF_PACKAGE.
  const references = pins.filter(({ name }) => name !== EF_TOOL).map(({ name, version }) => `<PackageReference Include="${name}" Version="${version}" />`)
  writeFileSync(
    join(dir, 'inventory.csproj'),
    `<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>${framework}</TargetFramework></PropertyGroup><ItemGroup>${references.join('')}</ItemGroup></Project>`,
  )
  await run('dotnet restore', dir)
  const found = [
    ...readDotnet(await run('dotnet list package --outdated --format json', dir)),
    ...readDotnet(await run('dotnet list package --deprecated --format json', dir)),
  ]
  return [...found, ...found.filter(({ name }) => name === EF_PACKAGE).map((same) => ({ ...same, name: EF_TOOL }))]
}

// ── The report ─────────────────────────────────────────────────────────────────────────────────

// What semver promises will still work: the same major or, below 1.0, the same minor.
const lineOf = (version: string): string => version.split('.').slice(0, version.startsWith('0.') ? 2 : 1).join('.')

export const formatReport = (pins: readonly Pin[], found: readonly Found[], tools: readonly string[], overrides: readonly string[] = []): string => {
  const rows = (ecosystem: string): readonly Pin[] => pins.filter((pin) => pin.ecosystem === ecosystem)
  const asked = [...rows('npm'), ...rows('nuget')]
  const versionOf = (name: string): string => asked.find((pin) => pin.name.toLowerCase() === name.toLowerCase())?.version ?? '?'
  const newer = found.flatMap(({ name, latest }) =>
    latest === undefined ? [] : [`${name}：${versionOf(name)} → ${latest}${lineOf(latest) === lineOf(versionOf(name)) ? '' : '（可能不相容）'}`],
  )
  const retired = found.flatMap(({ name, retired }) => (retired === undefined ? [] : [`${name} ${versionOf(name)}：${retired}`]))
  const section = (title: string, lines: readonly string[]): readonly string[] => (lines.length === 0 ? [] : ['', title, ...lines.map((line) => `- ${line}`)])
  return [
    `查了 ${asked.length} 個寫死的版本：npm ${rows('npm').length} 個、nuget ${rows('nuget').length} 個。npm 發布不到一天的新版不算，專案還裝不了。`,
    ...(newer.length === 0 ? ['每一個都是最新的。'] : []),
    ...section('有新版的：', newer),
    ...section('官方說不再更新的：', retired),
    ...section('為了補漏洞指定的版本，拿掉後 just audit 沒有漏洞就刪掉，還有就換成補好的最新版：', overrides),
    ...section('映像和電腦要裝的工具，這裡查不到，看官方發行頁：', [...rows('docker').map(({ name, version }) => `${name}：${version}`), ...tools]),
  ].join('\n')
}

const main = async (): Promise<void> => {
  const modules = await loadShared(STACKS)
  const stacks = await loadStacks(STACKS, modules)
  const [fuzz = '', fuzzTag = ''] = FUZZ_IMAGE.split(':')
  const pins = [...pinned(modules, stacks), { ecosystem: 'docker', name: fuzz, version: fuzzTag }]
  const framework = /<TargetFramework>([^<]+)</.exec(readFileSync(join(STACKS, 'core/dotnet/skeleton/Api/Api.csproj'), 'utf8'))?.[1] ?? ''
  const dir = mkdtempSync(join(tmpdir(), 'specforge-inventory-'))
  try {
    const [npm, net] = [join(dir, 'npm'), join(dir, 'net')]
    for (const path of [npm, net]) mkdirSync(path)
    const of = (ecosystem: string): readonly Pin[] => pins.filter((pin) => pin.ecosystem === ecosystem)
    const found = await Promise.all([askPnpm(npm, of('npm')), askDotnet(net, of('nuget'), framework)])
    console.log(formatReport(pins, found.flat(), toolsOf(modules, stacks), overridesOf(modules, stacks)))
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
  }
}

if (import.meta.main) await main()

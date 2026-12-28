// The inventory of the upgrade-stacks skill: asks npm, NuGet and Docker Hub about every version stacks/
// writes, and lists what is newer or no longer kept up. It reads stacks/ itself, so it needs no built
// project and also sees what only /build-product installs. A version it cannot ask about is listed
// as such and fails the run, so that it never passes for up to date.
//
//   node .claude/skills/upgrade-stacks/scripts/upgrade-inventory.ts
//
// What to upgrade is the user's decision, and the edits are the skill's.

import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { filesUnder, STACKS } from '../../../../skills/new-project/scripts/new-project.ts'
import { loadShared, loadStacks, type Module, type Spec, type Stack } from '../../../../stacks/registry.ts'
import { hubTags } from '../../../../stacks/shared/database/docker.ts'
import { catalogSpecs } from '../../../../stacks/shared/project/npm.ts'

type Newer = { readonly version: string; readonly breaking: boolean }
// `known` holds every version there is, `releases` those a project can take.
type Found = { readonly known: readonly string[]; readonly releases: readonly string[]; readonly retired?: string }

export type Pin = { readonly ecosystem: string; readonly name: string; readonly version: string }
export type Answer = Pin & { readonly newer?: readonly Newer[]; readonly retired?: string; readonly error?: string }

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

const compare = new Intl.Collator('en', { numeric: true }).compare

const get = async <T>(url: string): Promise<T> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} 回 ${response.status}`)
  return (await response.json()) as T
}

type NpmPackage = {
  readonly 'dist-tags': { readonly latest: string }
  readonly time: Readonly<Record<string, string>>
  readonly versions: Readonly<Record<string, { readonly deprecated?: string }>>
}
const askNpm = async (name: string, current: string): Promise<Found> => {
  const { 'dist-tags': tags, time, versions } = await get<NpmPackage>(`https://registry.npmjs.org/${name.replace('/', '%2f')}`)
  // minimumReleaseAge in the project's pnpm-workspace.yaml refuses anything younger.
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  return {
    known: Object.keys(versions),
    // A version above `latest` is out only for those who ask for it by name.
    releases: Object.entries(versions)
      .filter(([version, { deprecated }]) => deprecated === undefined && compare(version, tags.latest) <= 0 && (time[version] ?? '') < dayAgo)
      .map(([version]) => version),
    retired: versions[current]?.deprecated,
  }
}

type NugetEntry = {
  readonly version: string
  readonly listed?: boolean
  readonly deprecation?: { readonly message?: string; readonly reasons?: readonly string[]; readonly alternatePackage?: { readonly id: string } }
}
type NugetPage = { readonly '@id': string; readonly items?: readonly { readonly catalogEntry: NugetEntry }[] }
const askNuget = async (name: string, current: string): Promise<Found> => {
  const index = await get<{ items: readonly NugetPage[] }>(`https://api.nuget.org/v3/registration5-gz-semver2/${name.toLowerCase()}/index.json`)
  // The index of a package with many versions only points at its pages.
  const pages = await Promise.all(index.items.map(async (page) => page.items ?? (await get<NugetPage>(page['@id'])).items ?? []))
  const entries = pages.flat().map(({ catalogEntry }) => catalogEntry)
  const deprecation = entries.find(({ version }) => version === current)?.deprecation
  return {
    known: entries.map(({ version }) => version),
    releases: entries.filter(({ listed }) => listed !== false).map(({ version }) => version),
    ...(deprecation && {
      retired: `${deprecation.message ?? deprecation.reasons?.join('、') ?? ''}${deprecation.alternatePackage ? `（改用 ${deprecation.alternatePackage.id}）` : ''}`,
    }),
  }
}

const askDocker = async (name: string, current: string): Promise<Found> => {
  const known: string[] = []
  for (let major = Number(current.split('.')[0]); ; major++) {
    const tags = await hubTags(name, major)
    if (tags.length === 0) return { known, releases: known }
    known.push(...tags)
  }
}

const REGISTRIES: Readonly<Record<string, (name: string, current: string) => Promise<Found>>> = { npm: askNpm, nuget: askNuget, docker: askDocker }

// What semver promises will still work: the same major or, below 1.0, the same minor.
const lineOf = (version: string): string => version.split('.').slice(0, version.startsWith('0.') ? 2 : 1).join('.')

// The newest release of the line in use and, when a later line is out, the newest of all.
export const newerThan = (current: string, releases: readonly string[]): readonly Newer[] => {
  const later = releases.filter((version) => /^\d+(\.\d+)+$/.test(version) && compare(version, current) > 0).toSorted(compare)
  const inLine = later.findLast((version) => lineOf(version) === lineOf(current))
  const newest = later.at(-1)
  return [
    ...(inLine === undefined ? [] : [{ version: inLine, breaking: false }]),
    ...(newest === undefined || newest === inLine ? [] : [{ version: newest, breaking: true }]),
  ]
}

const answerOf = async (pin: Pin): Promise<Answer> => {
  try {
    const { known, releases, retired } = await (REGISTRIES[pin.ecosystem] as (typeof REGISTRIES)[string])(pin.name, pin.version)
    if (!known.includes(pin.version)) throw new Error(`官方沒有 ${pin.version} 這一版`)
    return { ...pin, newer: newerThan(pin.version, releases), ...(retired && { retired: retired.replace(/\s+/g, ' ') }) }
  } catch (error) {
    return { ...pin, error: error instanceof Error ? error.message : String(error) }
  }
}

// npm sends all of a package's versions, tens of MB for some, so not all are asked at once.
const AT_ONCE = 6
export const ask = async (pins: readonly Pin[]): Promise<readonly Answer[]> => {
  const answers: Answer[] = []
  for (let i = 0; i < pins.length; i += AT_ONCE) answers.push(...(await Promise.all(pins.slice(i, i + AT_ONCE).map(answerOf))))
  return answers
}

// ── The report ─────────────────────────────────────────────────────────────────────────────────

export const formatReport = (answers: readonly Answer[], tools: readonly string[]): string => {
  const count = Object.entries(Object.groupBy(answers, ({ ecosystem }) => ecosystem)).map(([ecosystem, all]) => `${ecosystem} ${all?.length} 個`)
  const newer = answers.flatMap(({ ecosystem, name, version, newer = [] }) =>
    newer.length === 0
      ? []
      : [`${ecosystem} ${name}：${version} → ${newer.map((to) => `${to.version}${to.breaking ? '（可能不相容）' : ''}`).join('、')}`],
  )
  const retired = answers.flatMap(({ ecosystem, name, version, retired }) => (retired === undefined ? [] : [`${ecosystem} ${name} ${version}：${retired}`]))
  const failed = answers.flatMap(({ ecosystem, name, error }) => (error === undefined ? [] : [`${ecosystem} ${name}：${error}`]))
  const section = (title: string, lines: readonly string[]): readonly string[] => (lines.length === 0 ? [] : ['', title, ...lines.map((line) => `- ${line}`)])
  return [
    `查了 ${answers.length} 個寫死的版本：${count.join('、')}。npm 發布不到一天的新版不算，專案還裝不了。`,
    ...(newer.length + failed.length === 0 ? ['每一個都是最新的。'] : []),
    ...section('有新版的：', newer),
    ...section('官方說不再更新的：', retired),
    ...section('沒查到的，不知道有沒有新版，再跑一次：', failed),
    ...section('電腦要裝的工具，這裡查不到，看官方發行頁：', tools),
  ].join('\n')
}

const main = async (): Promise<void> => {
  const modules = await loadShared(STACKS)
  const stacks = await loadStacks(STACKS, modules)
  const answers = await ask(pinned(modules, stacks))
  console.log(formatReport(answers, toolsOf(modules, stacks)))
  if (answers.some(({ error }) => error !== undefined)) process.exitCode = 1
}

if (import.meta.main) await main()

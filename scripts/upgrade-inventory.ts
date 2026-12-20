// The 盤點 (inventory) step of the upgrade-stacks skill: against a project that init has already
// built and installed, report every pinned version with a newer one available, flagging majors.
// npm/NuGet use the platform's own `outdated`; Docker images have none, so they go through hubTags.
//
//   node scripts/upgrade-inventory.ts <project-dir>
//
// The version edits themselves are the maintainer's, guided by the skill; this only lists candidates.

import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { hubTags } from '../stacks/shared/database/docker.ts'

export type Newer = {
  readonly ecosystem: string
  readonly name: string
  readonly current: string
  readonly latest: string
  readonly major: boolean
}

const majorOf = (version: string): number => Number(version.split(/[.+-]/)[0])
const isMajor = (current: string, latest: string): boolean => majorOf(latest) > majorOf(current)

// `pnpm outdated --format json`: an object keyed by package name. pnpm exits non-zero when anything
// is outdated, so the caller reads stdout whatever the exit code.
type PnpmOutdated = Readonly<Record<string, { readonly current?: string; readonly latest?: string }>>
export const parsePnpm = (stdout: string): readonly Newer[] => {
  const text = stdout.trim()
  if (text === '') return []
  const json = JSON.parse(text) as PnpmOutdated
  return Object.entries(json).flatMap(([name, info]) => {
    const current = info.current ?? ''
    const latest = info.latest ?? ''
    if (current === '' || latest === '' || current === latest) return []
    return [{ ecosystem: 'npm', name, current, latest, major: isMajor(current, latest) }]
  })
}

// `dotnet list package --outdated --format json` (output version 1). It may print a restore banner
// before the JSON, and the same package can appear under several projects or frameworks.
type DotnetList = {
  readonly projects?: readonly {
    readonly frameworks?: readonly {
      readonly topLevelPackages?: readonly { readonly id: string; readonly resolvedVersion?: string; readonly latestVersion?: string }[]
    }[]
  }[]
}
export const parseDotnet = (stdout: string): readonly Newer[] => {
  const start = stdout.indexOf('{')
  if (start < 0) return []
  const json = JSON.parse(stdout.slice(start)) as DotnetList
  const found = new Map<string, Newer>()
  for (const project of json.projects ?? []) {
    for (const framework of project.frameworks ?? []) {
      for (const pkg of framework.topLevelPackages ?? []) {
        const current = pkg.resolvedVersion ?? ''
        const latest = pkg.latestVersion ?? ''
        if (current === '' || latest === '' || current === latest) continue
        found.set(`${pkg.id}@${latest}`, { ecosystem: 'nuget', name: pkg.id, current, latest, major: isMajor(current, latest) })
      }
    }
  }
  return [...found.values()]
}

// The exact major.minor image tags of compose.yaml (postgres:17.12), the only ones init writes. A
// bare major, latest or a patch tag is skipped: hubTags needs a major.minor to compare against.
export const imagesOf = (compose: string): readonly (readonly [string, string])[] =>
  [...compose.matchAll(/^[ \t]*image:[ \t]*["']?([^\s:"'#]+):(\d+\.\d+)(?![.\d])/gm)].map((m) => [m[1] ?? '', m[2] ?? ''])

const newestByMinor = (tags: readonly string[]): string | undefined =>
  [...tags].sort((a, b) => Number(a.split('.')[1]) - Number(b.split('.')[1])).at(-1)

// The newest tag of the current image's major, and of the next major if Docker Hub has one. A next
// major, when present, is the latest and is flagged; otherwise the newest minor of this major is.
export const dockerNewer = async (image: string, currentTag: string): Promise<Newer | null> => {
  const major = majorOf(currentTag)
  const [thisMajor, nextMajor] = await Promise.all([hubTags(image, major), hubTags(image, major + 1)])
  const newestNext = newestByMinor(nextMajor)
  const latest = newestNext ?? newestByMinor(thisMajor)
  if (latest === undefined || latest === currentTag) return null
  return { ecosystem: 'docker', name: image, current: currentTag, latest, major: newestNext !== undefined }
}

export const formatReport = (items: readonly Newer[]): string => {
  if (items.length === 0) return '每個鎖定的版本都是最新的。'
  const line = (n: Newer): string => `  ${n.ecosystem}: ${n.name}  ${n.current} → ${n.latest}${n.major ? '  ⚠ 主版號' : ''}`
  return ['有新版本的鎖定套件（更新與否逐項由使用者決定；主版號另外標出）：', ...items.map(line)].join('\n')
}

const stdoutOf = (command: string, args: readonly string[], cwd: string): string => {
  const result = spawnSync(command, [...args], { cwd, encoding: 'utf8', shell: process.platform === 'win32' })
  return result.stdout ?? ''
}

const main = async (): Promise<void> => {
  const dir = process.argv[2]
  if (dir === undefined || !existsSync(dir)) {
    console.error('用法：node scripts/upgrade-inventory.ts <專案目錄>（要先用 init 建好並安裝過）')
    process.exit(1)
  }
  const items: Newer[] = [...parsePnpm(stdoutOf('pnpm', ['outdated', '--format', 'json'], dir))]
  // global.json marks a .NET project; a project without one (the hono core) has nothing for dotnet.
  if (existsSync(join(dir, 'global.json'))) {
    items.push(...parseDotnet(stdoutOf('dotnet', ['list', 'package', '--outdated', '--format', 'json'], dir)))
  }
  const compose = join(dir, 'compose.yaml')
  if (existsSync(compose)) {
    for (const [image, tag] of imagesOf(readFileSync(compose, 'utf8'))) {
      const newer = await dockerNewer(image, tag)
      if (newer !== null) items.push(newer)
    }
  }
  console.log(formatReport(items))
}

if (import.meta.main) await main()

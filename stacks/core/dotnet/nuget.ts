// NuGet's version files. With Central Package Management every version is a PackageVersion of
// Directory.Packages.props, written as a floating version (10.*, *); project files hold none.

import { exec } from 'node:child_process'
import { basename } from 'node:path'
import { promisify } from 'node:util'
import type { PackageSource, Spec } from '../../registry.ts'

const execAsync = promisify(exec)

const MSBUILD = /\.(csproj|props|targets)$/
const VERSIONED = /(<Package(?:Version|Reference)\s+Include="([^"]+)"\s+Version=")([^"]+)"/g

type Search = {
  readonly problems?: readonly unknown[]
  readonly searchResult?: readonly { readonly packages?: readonly { readonly version: string }[] }[]
}

const isRange = (spec: string): boolean => !/^\d+(\.\d+)*$/.test(spec)

// Every Version and VersionOverride of an MSBuild file, as an attribute in either quote or as a child
// element, named after the closest Include before it.
const msbuildSpecs = (text: string): readonly Spec[] =>
  [...text.matchAll(/\bVersion(?:Override)?\s*=\s*(["'])(.*?)\1|<Version(?:Override)?>\s*([^<]*?)\s*<\//g)].map(
    (m): Spec => {
      const includes = [...text.slice(0, m.index).matchAll(/\bInclude\s*=\s*["']([^"']+)["']/g)]
      return [includes.at(-1)?.[1] ?? '?', m[2] ?? m[3] ?? '']
    },
  )

export const nuget: PackageSource = {
  holds: (path) => MSBUILD.test(basename(path)),
  rewrite: (_path, text, pin) =>
    text.replace(VERSIONED, (whole, head: string, name: string, range: string) => {
      const version = isRange(range) ? pin(name, range) : undefined
      return version === undefined ? whole : `${head}${version}"`
    }),
  ranges: (_path, text) => msbuildSpecs(text).filter(([, spec]) => isRange(spec)),
  releases: async (name, range, cwd) => {
    if (!/^(\d+\.)*\*$/.test(range)) throw new Error(`只支援 NuGet 浮動版本（例如 10.*、*），不支援「${range}」`)
    // dotnet asks the package sources this machine is set up with, and leaves unlisted versions out.
    const { stdout } = await execAsync(`dotnet package search ${name} --exact-match --format json`, { cwd })
    const { problems = [], searchResult = [] } = JSON.parse(stdout) as Search
    const all = searchResult.flatMap((source) => source.packages ?? []).map((found) => found.version)
    if (all.length === 0 && problems.length > 0) throw new Error(JSON.stringify(problems))
    return { all, inRange: all.filter((v) => v.startsWith(range.slice(0, -1))) }
  },
}

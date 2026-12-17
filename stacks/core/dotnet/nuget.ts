// NuGet's version files. With Central Package Management every version is a PackageVersion of
// Directory.Packages.props, written exact; project files hold none. The local tool manifest
// (.config/dotnet-tools.json) writes one per tool.

import { basename } from 'node:path'
import type { PackageSource, Spec } from '../../registry.ts'

const MSBUILD = /\.(csproj|props|targets)$/
const TOOL_MANIFEST = 'dotnet-tools.json'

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

// Every tool of the manifest, read as JSON: the safety net for what a flat regex misses.
const toolSpecs = (text: string): readonly Spec[] =>
  Object.entries((JSON.parse(text) as { tools?: Record<string, { version?: string }> }).tools ?? {}).map(
    ([name, tool]): Spec => [name, tool.version ?? ''],
  )

export const nuget: PackageSource = {
  holds: (path) => MSBUILD.test(basename(path)) || basename(path) === TOOL_MANIFEST,
  ranges: (path, text) =>
    (basename(path) === TOOL_MANIFEST ? toolSpecs(text) : msbuildSpecs(text)).filter(([, spec]) => isRange(spec)),
}

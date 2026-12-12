// npm's version files. Every version is in the catalog of pnpm-workspace.yaml; package.json files
// refer to it as "catalog:" (or to a workspace package as "workspace:*"), so a range there fails init.

import { exec } from 'node:child_process'
import { basename } from 'node:path'
import { promisify } from 'node:util'
import type { PackageSource, Spec } from '../registry.ts'

const execAsync = promisify(exec)

// `  name: range` and `  "@scope/name": range` under the top-level `catalog:` key.
const CATALOG_ENTRY = /^( {2}("?)([^"#\s:][^"\s:]*)\2: *"?)([^\s#"]+)/

const isRange = (spec: string): boolean => !/^\d+(\.\d+)*$/.test(spec) && !/^(workspace|catalog):/.test(spec)

const rewrite: PackageSource['rewrite'] = (path, text, pin) => {
  if (basename(path) !== 'pnpm-workspace.yaml') return text
  let inCatalog = false
  return text
    .split(/(?<=\n)/)
    .map((line) => {
      if (/^[^\s#]/.test(line)) inCatalog = /^catalog:\s*(#.*)?\s*$/.test(line)
      if (!inCatalog) return line
      return line.replace(CATALOG_ENTRY, (entry, head: string, _quote: string, name: string, range: string) => {
        const version = isRange(range) ? pin(name, range) : undefined
        return version === undefined ? entry : `${head}${version}`
      })
    })
    .join('')
}

// Entries under the top-level catalog: and catalogs: keys, whatever their indentation, quotes or
// comments. A catalog written inline is returned whole, so it counts as a range.
const catalogSpecs = (text: string): readonly Spec[] => {
  let inCatalog = false
  return text.split(/\r?\n/).flatMap((line): Spec[] => {
    const key = line.match(/^([^\s#][^:]*):(.*)$/)
    if (key !== null) {
      inCatalog = /^catalogs?$/.test((key[1] ?? '').trim())
      const inline = (key[2] ?? '').replace(/#.*/, '').trim()
      return inCatalog && inline !== '' ? [[key[1] ?? '', inline]] : []
    }
    const entry = inCatalog ? line.match(/^\s+["']?([^"'#\s:]+)["']?\s*:\s*["']?([^"'#\s]+)/) : null
    return entry === null ? [] : [[entry[1] ?? '', entry[2] ?? '']]
  })
}

const manifestSpecs = (text: string): readonly Spec[] => {
  const json = JSON.parse(text) as Partial<Record<string, Record<string, string>>>
  return ['dependencies', 'devDependencies', 'optionalDependencies'].flatMap((key) => Object.entries(json[key] ?? {}))
}

const specsOf = (path: string, text: string): readonly Spec[] => {
  const file = basename(path)
  if (file === 'package.json') return manifestSpecs(text)
  return file === 'pnpm-workspace.yaml' ? catalogSpecs(text) : []
}

const view = async (what: string, cwd: string): Promise<readonly string[]> => {
  const { stdout } = await execAsync(`npm view ${what} --json`, { cwd })
  if (stdout.trim() === '') return []
  const found: unknown = JSON.parse(stdout)
  return (Array.isArray(found) ? found : [found]).filter((v): v is string => typeof v === 'string')
}

export const npm: PackageSource = {
  holds: (path) => ['package.json', 'pnpm-workspace.yaml'].includes(basename(path)),
  rewrite,
  ranges: (path, text) => specsOf(path, text).filter(([, spec]) => isRange(spec)),
  releases: async (name, range, cwd) => {
    const [inRange, all] = await Promise.all([view(`"${name}@${range}" version`, cwd), view(`"${name}" versions`, cwd)])
    return { all, inRange }
  },
}

export { catalogSpecs, manifestSpecs }

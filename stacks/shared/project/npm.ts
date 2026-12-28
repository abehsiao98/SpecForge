// npm's version files. Every version is in the catalog of pnpm-workspace.yaml; package.json files
// refer to it as "catalog:" (or to a workspace package as "workspace:*"), so a range there fails
// new-project.

import { basename } from 'node:path'
import type { PackageSource, Spec } from '../../registry.ts'

const isRange = (spec: string): boolean => !/^\d+(\.\d+)*$/.test(spec) && !/^(workspace|catalog):/.test(spec)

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

export const npm: PackageSource = {
  holds: (path) => ['package.json', 'pnpm-workspace.yaml'].includes(basename(path)),
  ranges: (path, text) => specsOf(path, text).filter(([, spec]) => isRange(spec)),
}

export { catalogSpecs, manifestSpecs }

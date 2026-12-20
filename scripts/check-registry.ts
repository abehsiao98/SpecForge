import { readFileSync } from 'node:fs'
import { join, matchesGlob, relative } from 'node:path'
import { loadShared, loadStacks, type Module, modulesFor, type Stack } from '../stacks/registry.ts'
import { catalogSpecs, manifestSpecs, npm } from '../stacks/shared/project/npm.ts'
import { assemble, deriveNames, filesUnder, sourcesOf } from '../skills/init/scripts/init.ts'

// What init cannot see when it builds one project from the stacks/ tree:
// - the baseline features live only in shared/, one directory per end, and no stack ships its own;
// - every npm dependency is written "catalog:" or "workspace:", and each catalog name has one entry,
//   in the CATALOG fill of the shared module or the stack that uses it; a manifest names only what
//   every project it lands in has;
// - every protected glob names at least one file, but one that starts with **/ and so also guards
//   files that do not exist yet: a module's a file of some project init builds, a stack's a skeleton
//   file (one that starts with / a file of the stack's root/);
// - no project, whichever stack it takes for each end, gets two files on one path;
// - norms carry no links to other norms, the modules' say where they load and the stacks' leave
//   that to init; every language and every stack has some.

// Every choice of one stack per end.
const everyProject = (stacks: readonly Stack[]): Stack[][] => {
  const ends = [...new Set(stacks.map((s) => s.end))]
  return ends.reduce<Stack[][]>(
    (projects, end) => projects.flatMap((p) => stacks.filter((s) => s.end === end).map((s) => [...p, s])),
    [[]],
  )
}

const readText = (path: string): string => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')

const catalogNames = (text: string): string[] =>
  catalogSpecs(`catalog:\n${text.replace(/^/gm, '  ')}\n`).map(([name]) => name)

const ownerOf = (x: Module | Stack): string => ('end' in x ? `${x.end}/${x.id}` : `shared/${x.id}`)

const TARGET = '/p'

export const validateStacks = async (stacksDir: string): Promise<string[]> => {
  const modules = await loadShared(stacksDir)
  const stacks = await loadStacks(stacksDir, modules)
  const problems: string[] = []
  const ignore = modules.flatMap((m) => m.ignore ?? [])
  const moduleFiles = new Map(modules.map((m) => [m, filesUnder(m.skeleton, ignore)]))
  const skeletonFiles = new Map(stacks.map((s) => [s, filesUnder(s.skeleton, [...ignore, ...(s.ignore ?? [])])]))
  const rootFiles = new Map(stacks.map((s) => [s, filesUnder(s.root, ignore)]))

  // Baseline features: one directory per end in shared/, none in the stacks.
  const sharedFiles = [...moduleFiles.values()].flat()
  for (const end of new Set(stacks.map((s) => s.end))) {
    if (!sharedFiles.some((p) => p.startsWith(`specs/baseline/${end}/`) && p.endsWith('.feature'))) {
      problems.push(`shared: no baseline features for the ${end} end (skeleton/specs/baseline/${end}/)`)
    }
  }
  for (const stack of stacks) {
    for (const path of (skeletonFiles.get(stack) ?? []).filter((p) => p.endsWith('.feature'))) {
      problems.push(`${ownerOf(stack)}: ${path} is a feature; baseline features live in shared/`)
    }
  }

  // npm: versions only in the CATALOG fills, each name once.
  const fills = new Map<Module | Stack, string[]>(
    [...modules, ...stacks].map((x) => [x, catalogNames(x.fills?.['CATALOG'] ?? '')]),
  )
  const namesOf = (owners: readonly (Module | Stack)[]): string[] => owners.flatMap((x) => fills.get(x) ?? [])
  // What every project has: the areas and their languages; a language module's files also come with it.
  const always = modulesFor(modules, [])
  const manifests = [
    ...modules.map((m) => ({ owner: m, root: m.skeleton, files: moduleFiles.get(m) ?? [], known: namesOf([...always, m]) })),
    ...stacks.map((s) => ({
      owner: s,
      root: s.skeleton,
      files: skeletonFiles.get(s) ?? [],
      known: namesOf([...modulesFor(modules, [s]), s]),
    })),
  ]
  for (const { owner, root, files, known } of manifests) {
    for (const path of files.filter((p) => p.split('/').pop() === 'package.json')) {
      for (const [name, spec] of manifestSpecs(readText(join(root, path)))) {
        if (spec.startsWith('workspace:')) continue
        if (spec !== 'catalog:') {
          problems.push(`${ownerOf(owner)}: ${path}: ${name} is "${spec}"; write "catalog:" and put the version in a CATALOG fill`)
        } else if (!known.includes(name)) {
          problems.push(`${ownerOf(owner)}: ${path}: ${name} is in no CATALOG fill that comes with this file`)
        }
      }
    }
  }
  for (const [i, module] of modules.entries()) {
    for (const other of modules.slice(i + 1)) {
      for (const name of (fills.get(module) ?? []).filter((n) => (fills.get(other) ?? []).includes(n))) {
        problems.push(`${ownerOf(module)} and ${ownerOf(other)} both list ${name}`)
      }
    }
  }
  const shared = namesOf(modules)
  for (const stack of stacks) {
    const names = fills.get(stack) ?? []
    for (const name of names.filter((n) => shared.includes(n))) {
      problems.push(`${ownerOf(stack)}: ${name} is in a shared module's CATALOG fill already`)
    }
    for (const other of stacks.filter((s) => s.end > stack.end)) {
      for (const name of names.filter((n) => (fills.get(other) ?? []).includes(n))) {
        problems.push(`${ownerOf(stack)} and ${ownerOf(other)} both list ${name}; move it to the shared module it belongs to`)
      }
    }
  }

  // Versions are written exact: a range changes only through the upgrade-stacks skill (重構計畫 §7).
  const sources = sourcesOf(modules, stacks)
  const note = 'write an exact version (ranges change only through the upgrade-stacks skill)'
  const rangeProblems = (owner: string, root: string, paths: readonly string[]): string[] =>
    paths.flatMap((path) => {
      const full = join(root, path)
      const held = sources.filter((s) => s.holds(full))
      // package.json only says "catalog:"/"workspace:"; its placement is checked above.
      if (held.length === 0 || path.split('/').pop() === 'package.json') return []
      const text = readText(full)
      return held.flatMap((s) => s.ranges(full, text)).map(([name, spec]) => `${owner}: ${path}: ${name} is "${spec}"; ${note}`)
    })
  for (const module of modules) problems.push(...rangeProblems(ownerOf(module), module.skeleton, moduleFiles.get(module) ?? []))
  for (const stack of stacks) {
    problems.push(...rangeProblems(ownerOf(stack), stack.skeleton, skeletonFiles.get(stack) ?? []))
    problems.push(...rangeProblems(ownerOf(stack), stack.root, rootFiles.get(stack) ?? []))
  }
  // The CATALOG fills are merged into the project's catalog, so check them where they live.
  for (const owner of [...modules, ...stacks]) {
    const wrapped = `catalog:\n${(owner.fills?.['CATALOG'] ?? '').replace(/^/gm, '  ')}\n`
    for (const [name, spec] of npm.ranges('pnpm-workspace.yaml', wrapped)) {
      problems.push(`${ownerOf(owner)}: CATALOG fill: ${name} is "${spec}"; ${note}`)
    }
  }

  // Every project builds; what they hold is what the modules' protected globs are matched against.
  const projectFiles = new Set<string>()
  let unbuilt = 0
  for (const chosen of everyProject(stacks)) {
    try {
      const { verbatim, outputs } = assemble(modules, chosen, sources, deriveNames('Registry Check'), TARGET)
      for (const path of [...verbatim.map((c) => c.to), ...outputs.map((o) => o.path)]) {
        projectFiles.add(relative(TARGET, path).replaceAll('\\', '/'))
      }
    } catch (error) {
      unbuilt += 1
      problems.push(`${chosen.map(ownerOf).join(' + ')}: ${(error as Error).message}`)
    }
  }

  // Protected globs must name files, or they protect nothing. A module's are checked once every
  // project builds, as a project missing from the list would make them look unmatched.
  const unmatched = (globs: readonly string[], files: Iterable<string>): string[] =>
    globs.filter((glob) => !glob.startsWith('**/') && ![...files].some((file) => matchesGlob(file, glob)))
  for (const module of unbuilt === 0 ? modules : []) {
    for (const glob of unmatched(module.protected ?? [], projectFiles)) problems.push(`${ownerOf(module)}: protected ${glob} matches no file`)
  }
  for (const stack of stacks) {
    const fromRoot = stack.protected.filter((glob) => glob.startsWith('/')).map((glob) => glob.slice(1))
    const fromSlot = stack.protected.filter((glob) => !glob.startsWith('/'))
    const missing = [
      ...unmatched(fromSlot, skeletonFiles.get(stack) ?? []),
      ...unmatched(fromRoot, rootFiles.get(stack) ?? []).map((glob) => `/${glob}`),
    ]
    for (const glob of missing) problems.push(`${ownerOf(stack)}: protected ${glob} matches no file`)
  }

  // Norms are copied into the project's .claude/rules/, where links between them would break.
  const norms = [
    ...modules.map((m) => ({ owner: ownerOf(m), dir: m.rules, frontmatter: true, required: m.language })),
    ...stacks.map((s) => ({ owner: ownerOf(s), dir: s.rules, frontmatter: false, required: true })),
  ]
  for (const { owner, dir, frontmatter, required } of norms) {
    const files = filesUnder(dir).filter((p) => p.endsWith('.md'))
    if (required && files.length === 0) problems.push(`${owner}: no norms in rules/`)
    for (const path of files) {
      const text = readText(join(dir, path))
      if (/\]\([^)]*\.md\b/.test(text)) problems.push(`${owner}: rules/${path} links to another file; name it instead`)
      const hasPaths = /^---\npaths:\n/.test(text)
      if (frontmatter && !hasPaths) problems.push(`${owner}: rules/${path} needs a paths: frontmatter`)
      if (!frontmatter && text.startsWith('---\n')) problems.push(`${owner}: rules/${path} has frontmatter; init adds paths: from the slot`)
    }
  }
  return problems
}

if (import.meta.main) {
  const problems = await validateStacks(join(import.meta.dirname, '..', 'stacks'))
  console.log(problems.length === 0 ? 'OK' : problems.join('\n'))
  process.exitCode = problems.length === 0 ? 0 : 1
}

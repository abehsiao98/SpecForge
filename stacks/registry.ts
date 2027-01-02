// The stack registry is this directory tree.
// - A folder with a module.ts is an area (project, contract, …), which every project gets; each folder
//   of languages/ is a language, which a project gets when one of its stacks or areas declares it.
//   module.ts is a default-exported ModuleDefinition.
// - Every other <end>/<id>/ is a stack. stack.ts is a default-exported StackDefinition.
// They all hold the same folders, and no other (strayEntries):
//   files/   copied to the slot (an area or a language without a slot: to the project root)
//   root/    copied to the project root, for what does not belong in the slot
//   rules/   norms: a stack's load for files in its slot, the others carry their own `paths:`
//   tests/   what checks it here: its *.test.ts, bad-code/ (code written wrong on purpose, laid out as
//            the slot), and the samples; no project gets them
//   probe/   a stack's own part of the real run's probe (scripts/probe/), laid out as its slot
// Adding a stack, an area or a language adds a directory; nothing here, in new-project.ts or in the
// skills changes.

import { existsSync, readdirSync } from 'node:fs'
import { join, matchesGlob } from 'node:path'
import { pathToFileURL } from 'node:url'

export type ToolSpec = {
  readonly id: string
  readonly label: string
  readonly min?: string
  // Only this major will do: an SDK 12 alone cannot run the net11.0 tests (no .NET 11 runtime).
  readonly major?: number
  // Every x.y.z in its output counts as an installed version.
  readonly probe: string
  readonly install: string
  readonly purpose: string
}

// A command that must exit 0. With `count`, its output must also report at least one passing
// scenario or test (group 1 of `pattern`): zero means nothing ran, which new-project treats as a
// failure. `sample` is a summary line the runner prints; the tests check that `pattern` reads it.
export type Check = {
  readonly run: string
  readonly count?: { readonly pattern: RegExp; readonly sample: string }
}

// How the web tests start a core (`just core-for-tests`): `run` from the project root, with `env`.
// It serves port 5100 on the test database (compose.yaml's db-test, localhost:5433) and lets
// http://localhost:3100 call it. Name placeholders such as {{PROJECT_DB_NAME}} are filled in.
export type TestServer = { readonly run: string; readonly env: Readonly<Record<string, string>> }

export type Spec = readonly [name: string, spec: string]

// What in a migration loses data or needs the rows already there seen to first, and in plain words
// (the interface language) what it does. A change the user agreed to is fine: `just migration` and
// `just migration-report` only list these (database/files/tools/migration-report.ts).
export type MigrationRisk = { readonly pattern: RegExp; readonly means: string }

export type Migration = {
  // Adds a migration for the data model's changes (`just migration <name>`), `{{name}}` being its name.
  readonly add: string
  // The migration files, as globs from the slot, but `except`: what the tool writes beside them.
  readonly files: readonly string[]
  readonly except?: readonly string[]
  // Where the change ends in a file, when what follows undoes it (EF Core's Down).
  readonly until?: string
  readonly risks: readonly MigrationRisk[]
}

// One package ecosystem's version files. The stacks write exact versions and new-project copies
// them, so a source only says which files it owns and finds any version in them still written as a
// range.
export type PackageSource = {
  readonly holds: (path: string) => boolean
  // The dependencies written as a range, not an exact version. Read loosely: a line this does not
  // recognise reaches the project unchecked, so it is better to over-report than to miss one.
  readonly ranges: (path: string, text: string) => readonly Spec[]
}

// What one area or language brings; it leaves out what it has none of.
export type ModuleDefinition = {
  // Where files/ goes, from the project root; the root itself when left out.
  readonly slot?: string
  readonly tools?: readonly ToolSpec[]
  // The version files of an ecosystem this module brings.
  readonly packages?: readonly PackageSource[]
  // Placeholders in this module's files, which the other modules and the stacks fill (their `fills`).
  readonly placeholders?: readonly string[]
  // Lines for the placeholders, such as this module's catalog entries.
  readonly fills?: Readonly<Record<string, string>>
  // Run in the project root after the files are written, before the stacks' own install.
  readonly install?: readonly string[]
  readonly verify?: readonly Check[]
  // `just audit`: list the packages with known vulnerabilities, from the project root. A failing
  // command does not stop the next, nor fail the recipe: upgrading is the user's decision.
  readonly audit?: readonly string[]
  // Globs from the project root that Claude Code may change only after the user agrees. One that
  // starts with **/ also guards files that do not exist yet.
  readonly protected?: readonly string[]
  // Commands that add or upgrade packages, and so change the version list: Claude Code asks the user
  // before it runs one. Written as Claude Code's Bash permission rules (* is any text); new-project
  // writes each for the PowerShell tool too.
  readonly packageCommands?: readonly string[]
  // Commands that write a protected file themselves, which no Edit rule covers: Claude Code asks the
  // user before it runs one too. Written as packageCommands are.
  readonly protectedCommands?: readonly string[]
  // Build and test output any files/ may hold locally, which new-project does not copy (see
  // isIgnored).
  readonly ignore?: readonly string[]
  // The languages this module's own files are written in (folders of languages/).
  readonly languages?: readonly string[]
  // Rows of techstack.md's toolchain table.
  readonly toolchain?: readonly string[]
}

// How a core's own tool breaks its code (packages/acceptance/src/mutate.ts). `run` is started from the
// project root and breaks the lines of MUTATION_FILES ({"<path>": [[first, last], …]}) one place at a
// time, MUTATION_WORKERS at once: the code itself, or its texts when MUTATION_KIND is "text". On each it
// runs node with MUTATION_TEST's arguments, where ACCEPTANCE_CORE starts the broken core from the
// current folder and MUTANT is the mutant's id; exit 0 means no test saw it. It writes the
// mutation-testing-report-schema JSON to MUTATION_REPORT.
type Mutation = {
  readonly run: string
  // The core's own code, as git pathspecs from the project root without spaces: not what is generated.
  readonly code: readonly string[]
}

export type StackDefinition = {
  readonly title: string
  readonly summary: string
  readonly slot: string
  // The languages of this stack's code (folders of languages/), whose norms and settings the
  // project gets.
  readonly languages: readonly string[]
  // Tools beyond the shared modules'. new-project checks every stack's at the start and stops if one is
  // missing, whichever stack the user picks.
  readonly tools: readonly ToolSpec[]
  // Environment for the commands new-project runs for this stack.
  readonly env?: Readonly<Record<string, string>>
  // Kebab-case project names this stack cannot take, beyond the ends' own package names.
  readonly reservedNames?: readonly string[]
  // The ecosystem of this stack's version files, when no shared module reads them.
  readonly packages?: PackageSource
  // Lines for the shared modules' placeholders, such as this stack's catalog entries.
  readonly fills?: Readonly<Record<string, string>>
  // Globs from the slot that Claude Code may change only after the user agrees; one that starts
  // with / is from the project root, for a file of root/. One that starts with **/ also guards files
  // that do not exist yet.
  readonly protected: readonly string[]
  // Like ModuleDefinition.packageCommands, for this stack's own package tools.
  readonly packageCommands?: readonly string[]
  // Build and test output this stack's files/ may hold locally, beyond the shared modules' (see isIgnored).
  readonly ignore?: readonly string[]
  readonly test: string
  // Starts this end for the shared acceptance tests (packages/acceptance), from the project root. A core
  // listens on ACCEPTANCE_PORT, applies its migrations to ACCEPTANCE_DATABASE (a postgres:// URL), lets
  // ACCEPTANCE_WEB_ORIGIN call it, lifts its rate limit, and sets its clock to the time a
  // POST /?now=<ISO time> to ACCEPTANCE_CLOCK_PORT brings. The web listens on ACCEPTANCE_PORT and calls
  // the core at ACCEPTANCE_API.
  readonly acceptance: string
  // Every core has one, for `just mutate`.
  readonly mutation?: Mutation
  // This end's dev server, for `just dev`, which starts the development database first.
  readonly dev: string
  // Every core has one: the core holds the database.
  readonly migration?: Migration
  // Every core has one, for the web tests.
  readonly testServer?: TestServer
  readonly install: readonly string[]
  readonly verify: readonly Check[]
  // Like ModuleDefinition.audit, for the packages the shared modules' commands do not reach.
  readonly audit?: readonly string[]
  // Pieces of specs/truth/techstack.md (project/techstack.template.md).
  readonly techstack: {
    readonly end: string
    readonly section: string
    readonly data: readonly string[]
    readonly tests: readonly string[]
    readonly toolchain: readonly string[]
  }
}

// The folders of an area, a language or a stack, as full paths; one it does not have is not there.
type Folders = Readonly<Record<'files' | 'root' | 'rules' | 'tests', string>>

export type Module = ModuleDefinition & Folders & {
  // Its folder under stacks/: contract, languages/typescript.
  readonly id: string
  readonly language: boolean
  // techstack.template.md, which one area holds: new-project fills it in as specs/truth/techstack.md.
  readonly techstack?: string
}

export type Stack = StackDefinition & Folders & {
  readonly end: string
  readonly id: string
  readonly probe: string
}

const foldersOf = (dir: string): Folders => ({
  files: join(dir, 'files'),
  root: join(dir, 'root'),
  rules: join(dir, 'rules'),
  tests: join(dir, 'tests'),
})

const MODULE = 'module.ts'
const STACK = 'stack.ts'
const TECHSTACK = 'techstack.template.md'
const LANGUAGES = 'languages'

const subdirs = (dir: string): readonly string[] =>
  readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''
const isTextList = (value: unknown): boolean => Array.isArray(value) && value.every(isText)
// Each is one line of a justfile recipe.
const isCommandList = (value: unknown): boolean =>
  Array.isArray(value) && value.every((command) => isText(command) && !/[\r\n]/.test(command))
const isTextMap = (value: unknown): boolean =>
  value !== null && typeof value === 'object' && Object.values(value).every((v) => typeof v === 'string')
const isCheck = (value: unknown): boolean => {
  const check = value as Partial<Check> | undefined
  const count = check?.count
  return isText(check?.run) && (count === undefined || (count.pattern instanceof RegExp && isText(count.sample)))
}
const isChecks = (value: unknown): boolean => Array.isArray(value) && value.length > 0 && value.every(isCheck)
const isPackageSource = (value: unknown): boolean => {
  const source = value as Partial<PackageSource> | undefined
  return ['holds', 'ranges'].every((key) => typeof source?.[key as keyof PackageSource] === 'function')
}

const failed = (fields: Record<string, boolean>): readonly string[] =>
  Object.entries(fields)
    .filter(([, ok]) => !ok)
    .map(([field]) => field)

const optional = (value: unknown, check: (v: unknown) => boolean): boolean => value === undefined || check(value)

// module.ts and stack.ts are only type-checked by an editor; Node strips the types, so the shapes are
// checked here.
const moduleProblems = (module: Partial<ModuleDefinition> | undefined): readonly string[] =>
  failed({
    slot: optional(module?.slot, isText),
    tools: optional(module?.tools, Array.isArray),
    packages: optional(module?.packages, (v) => Array.isArray(v) && v.every(isPackageSource)),
    placeholders: optional(module?.placeholders, isTextList),
    fills: optional(module?.fills, isTextMap),
    install: optional(module?.install, isTextList),
    verify: optional(module?.verify, isChecks),
    audit: optional(module?.audit, isCommandList),
    // Already from the project root: a leading / would make an absolute path of the rule.
    protected: optional(module?.protected, (v) => isTextList(v) && !(v as string[]).some((glob) => glob.startsWith('/'))),
    packageCommands: optional(module?.packageCommands, isTextList),
    protectedCommands: optional(module?.protectedCommands, isTextList),
    ignore: optional(module?.ignore, isTextList),
    languages: optional(module?.languages, isTextList),
    toolchain: optional(module?.toolchain, isTextList),
  })

const isMigration = (value: unknown): boolean => {
  const migration = value as Partial<Migration> | undefined
  const risks = migration?.risks
  return (
    isText(migration?.add) &&
    migration.add.includes('{{name}}') &&
    isTextList(migration.files) &&
    (migration.files?.length ?? 0) > 0 &&
    (migration.except === undefined || isTextList(migration.except)) &&
    (migration.until === undefined || isText(migration.until)) &&
    Array.isArray(risks) &&
    risks.length > 0 &&
    risks.every((risk: Partial<MigrationRisk> | undefined) => risk?.pattern instanceof RegExp && isText(risk.means))
  )
}
// just gets each variable as a parameter with a single-quoted default, so no quote and no new line.
const isTestServer = (value: unknown): boolean => {
  const server = value as Partial<TestServer> | undefined
  const env = server?.env
  return (
    isText(server?.run) &&
    !server.run.includes('\n') &&
    env !== null &&
    typeof env === 'object' &&
    Object.entries(env).every(([name, v]) => /^[A-Za-z_]\w*$/.test(name) && typeof v === 'string' && !/['\r\n]/.test(v))
  )
}

// Each is exported from the justfile in single quotes.
const isMutation = (value: unknown): boolean => {
  const mutation = value as Partial<Mutation> | undefined
  return (
    isText(mutation?.run) &&
    !/['\r\n]/.test(mutation.run) &&
    isTextList(mutation.code) &&
    (mutation.code?.length ?? 0) > 0 &&
    (mutation.code ?? []).every((path) => !/['\s]/.test(path))
  )
}

const stackProblems = (
  stack: Partial<StackDefinition> | undefined,
  placeholders: readonly string[],
  languages: readonly string[],
  end: string,
): readonly string[] => {
  const { techstack } = stack ?? {}
  return failed({
    title: isText(stack?.title),
    summary: isText(stack?.summary),
    slot: isText(stack?.slot),
    languages: isTextList(stack?.languages) && (stack?.languages ?? []).every((l) => languages.includes(l)),
    tools: Array.isArray(stack?.tools),
    env: stack?.env === undefined || isTextMap(stack.env),
    reservedNames: stack?.reservedNames === undefined || isTextList(stack.reservedNames),
    packages: stack?.packages === undefined || isPackageSource(stack.packages),
    fills: stack?.fills === undefined || (isTextMap(stack.fills) && Object.keys(stack.fills).every((k) => placeholders.includes(k))),
    protected: isTextList(stack?.protected),
    packageCommands: stack?.packageCommands === undefined || isTextList(stack.packageCommands),
    ignore: stack?.ignore === undefined || isTextList(stack.ignore),
    test: isText(stack?.test),
    dev: isText(stack?.dev),
    // One line of the justfile, in single quotes.
    acceptance: isText(stack?.acceptance) && !/['\r\n]/.test(stack.acceptance),
    mutation: end === 'core' ? isMutation(stack?.mutation) : stack?.mutation === undefined,
    migration: end === 'core' ? isMigration(stack?.migration) : stack?.migration === undefined || isMigration(stack.migration),
    testServer: end === 'core' ? isTestServer(stack?.testServer) : stack?.testServer === undefined,
    install: isTextList(stack?.install),
    verify: isChecks(stack?.verify),
    audit: stack?.audit === undefined || isCommandList(stack.audit),
    'techstack.end': isText(techstack?.end),
    'techstack.section': isText(techstack?.section),
    'techstack.data': isTextList(techstack?.data),
    'techstack.tests': isTextList(techstack?.tests),
    'techstack.toolchain': isTextList(techstack?.toolchain),
  })
}

// Whether a path of files/ ('/'-separated, from files/) is output by these patterns: one
// without '/' matches a name at any depth, one with '/' the path from files/, such as /dist. Case does not
// matter, as on Windows.
export const isIgnored = (path: string, patterns: readonly string[]): boolean => {
  const lower = path.toLowerCase()
  const name = lower.slice(lower.lastIndexOf('/') + 1)
  return patterns.some((pattern) => {
    const p = pattern.toLowerCase()
    return p.includes('/') ? matchesGlob(lower, p.replace(/^\//, '')) : matchesGlob(name, p)
  })
}

const definitionOf = async (file: string): Promise<unknown> => {
  if (!existsSync(file)) throw new Error(`沒有 ${file}`)
  return ((await import(pathToFileURL(file).href)) as { default?: unknown }).default
}

// A language's name, as the stacks and the areas declare it: typescript for languages/typescript.
export const languageOf = (module: Module): string => module.id.slice(LANGUAGES.length + 1)

const placeholdersOf = (modules: readonly Module[]): readonly string[] => modules.flatMap((m) => m.placeholders ?? [])

// What is in this folder but has no place in the layout above: nothing would copy it, load it or run it.
// A *.ts beside the definition is a part of it. What an editor or a tool leaves (.DS_Store, .vs,
// node_modules) is no one's mistake.
const strayEntries = (dir: string, folders: readonly string[], files: readonly string[]): readonly string[] =>
  readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith('.') && entry.name !== 'node_modules')
    .filter((entry) => (entry.isDirectory() ? !folders.includes(entry.name) : !files.includes(entry.name) && !entry.name.endsWith('.ts')))
    .map((entry) => entry.name)

const loadModule = async (stacksDir: string, id: string, language: boolean): Promise<Module> => {
  const dir = join(stacksDir, ...id.split('/'))
  const definition = (await definitionOf(join(dir, MODULE))) as ModuleDefinition
  if (definition === null || typeof definition !== 'object') throw new Error(`stacks/${id}/${MODULE} 沒有 default export`)
  const problems = moduleProblems(definition)
  if (problems.length > 0) throw new Error(`stacks/${id}/${MODULE} 的欄位缺少或寫錯：${problems.join('、')}`)
  const folders = foldersOf(dir)
  const stray = strayEntries(dir, Object.keys(folders), [TECHSTACK])
  if (stray.length > 0) throw new Error(`stacks/${id}/ 不該有 ${stray.join('、')}`)
  if (definition.slot === undefined && existsSync(folders.root)) throw new Error(`stacks/${id}/ 沒有寫 slot，root/ 的檔案放進 files/`)
  const techstack = join(dir, TECHSTACK)
  return { ...definition, ...folders, id, language, ...(existsSync(techstack) ? { techstack } : {}) }
}

// Every area, then every language, each in name order.
export const loadModules = async (stacksDir: string): Promise<readonly Module[]> => {
  // An end holds only folders, one per stack: a file, or a folder of an area, says it was meant as an area.
  const unnamed = subdirs(stacksDir).filter((name) => {
    if (name.startsWith('.') || name === 'node_modules' || name === LANGUAGES || existsSync(join(stacksDir, name, MODULE))) return false
    const entries = readdirSync(join(stacksDir, name), { withFileTypes: true }).filter((entry) => !entry.name.startsWith('.'))
    return entries.length === 0 || entries.some((entry) => !entry.isDirectory() || Object.keys(foldersOf('')).includes(entry.name))
  })
  if (unnamed.length > 0) throw new Error(`${unnamed.map((name) => `stacks/${name}/`).join('、')} 沒有 ${MODULE}`)
  const areas = subdirs(stacksDir).filter((name) => existsSync(join(stacksDir, name, MODULE)))
  const languages = subdirs(join(stacksDir, LANGUAGES))
  const modules = await Promise.all([
    ...areas.map((name) => loadModule(stacksDir, name, false)),
    ...languages.map((name) => loadModule(stacksDir, `${LANGUAGES}/${name}`, true)),
  ])
  const placeholders = placeholdersOf(modules)
  const problems = [
    ...modules.flatMap((m) =>
      (m.languages ?? []).filter((l) => !languages.includes(l)).map((l) => `${m.id} 用的語言 ${l} 不在 stacks/languages/`),
    ),
    ...placeholders.filter((p, i) => placeholders.indexOf(p) !== i).map((p) => `placeholder ${p} 有兩個模組宣告`),
    ...modules.flatMap((m) =>
      Object.keys(m.fills ?? {})
        .filter((key) => !placeholders.includes(key))
        .map((key) => `${m.id} 的 fills 有沒人宣告的 placeholder ${key}`),
    ),
    ...(modules.filter((m) => m.techstack !== undefined).length === 1 ? [] : [`${TECHSTACK} 要恰好有一份`]),
  ]
  if (problems.length > 0) throw new Error(`stacks/：${problems.join('；')}`)
  return modules
}

// What a project with these stacks gets beside them: every area, and the languages the areas and the
// stacks are written in.
export const modulesFor = (
  modules: readonly Module[],
  stacks: readonly Pick<StackDefinition, 'languages'>[],
): readonly Module[] => {
  const areas = modules.filter((m) => !m.language)
  const used = new Set([...areas, ...stacks].flatMap((x) => x.languages ?? []))
  return [...areas, ...modules.filter((m) => m.language && used.has(languageOf(m)))]
}

export const loadStacks = async (stacksDir: string, modules: readonly Module[]): Promise<readonly Stack[]> => {
  const ends = subdirs(stacksDir).filter((name) => name !== LANGUAGES && !existsSync(join(stacksDir, name, MODULE)))
  const dirs = ends.flatMap((end) => subdirs(join(stacksDir, end)).map((id) => ({ end, id })))
  const languages = modules.filter((m) => m.language).map(languageOf)
  return Promise.all(
    dirs.map(async ({ end, id }) => {
      const dir = join(stacksDir, end, id)
      const stack = (await definitionOf(join(dir, STACK))) as StackDefinition
      const problems = stackProblems(stack, placeholdersOf(modules), languages, end)
      if (problems.length > 0) {
        throw new Error(`stacks/${end}/${id}/${STACK} 的欄位缺少或寫錯：${problems.join('、')}`)
      }
      const folders = { ...foldersOf(dir), probe: join(dir, 'probe') }
      const stray = strayEntries(dir, Object.keys(folders), [])
      if (stray.length > 0) throw new Error(`stacks/${end}/${id}/ 不該有 ${stray.join('、')}`)
      return { ...stack, ...folders, end, id }
    }),
  )
}

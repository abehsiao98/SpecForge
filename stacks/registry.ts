// The stack registry is this directory tree. frame/ is what every project gets: frame.ts (a
// default-exported FrameDefinition), skeleton/ (copied to the project root) and rules/ (norms that
// carry their own `paths:`). Every other <end>/<id>/ is a stack: stack.ts (a default-exported
// StackDefinition), skeleton/ (copied to the stack's slot), an optional root/ (copied to the project
// root, for files a tool looks for there) and rules/ (norms that load for files in the slot). Adding
// a stack adds a directory; nothing here, in init.ts or in the skills changes.

import { existsSync, readdirSync } from 'node:fs'
import { join, matchesGlob } from 'node:path'
import { pathToFileURL } from 'node:url'

export type ToolSpec = {
  readonly id: string
  readonly label: string
  readonly min?: string
  // Only this major will do: an SDK 11 alone cannot run the net10.0 tests (no .NET 10 runtime).
  readonly major?: number
  // Every x.y.z in its output counts as an installed version.
  readonly probe: string
  readonly install: string
  readonly purpose: string
}

// A command that must exit 0. With `count`, its output must also report at least one passing
// scenario or test (group 1 of `pattern`): zero means nothing ran, which init treats as a failure.
// `sample` is a summary line the runner prints; the tests check that `pattern` reads it.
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
// `just migration-report` only list these (frame/skeleton/tools/migration-report.ts).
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

// One package ecosystem's version files. The stacks write exact versions and init copies them, so a
// source only says which files it owns and finds any version in them still written as a range.
export type PackageSource = {
  readonly holds: (path: string) => boolean
  // The dependencies written as a range, not an exact version. Read loosely: a line this does not
  // recognise reaches the project unchecked, so it is better to over-report than to miss one.
  readonly ranges: (path: string, text: string) => readonly Spec[]
}

export type FrameDefinition = {
  // Tools every project needs.
  readonly tools: readonly ToolSpec[]
  readonly packages: readonly PackageSource[]
  // Placeholders in the frame's files that the stacks fill (StackDefinition.fills).
  readonly fills: readonly string[]
  // Run in the project root after the files are written, before the stacks' own install.
  readonly install: readonly string[]
  readonly verify: readonly Check[]
  // `just audit`: list the packages with known vulnerabilities, from the project root. A failing
  // command does not stop the next, nor fail the recipe: upgrading is the user's decision.
  readonly audit: readonly string[]
  // Globs from the project root that Claude Code may change only after the user agrees. One that
  // starts with **/ also guards files that do not exist yet.
  readonly protected: readonly string[]
  // Commands that add or upgrade packages, and so change the version list: Claude Code asks the user
  // before it runs one. Written as Claude Code's Bash permission rules (* is any text); init writes
  // each for the PowerShell tool too.
  readonly packageCommands: readonly string[]
  // Commands that write a protected file themselves, which no Edit rule covers: Claude Code asks the
  // user before it runs one too. Written as packageCommands are.
  readonly protectedCommands: readonly string[]
  // Build and test output any skeleton may hold locally, which init does not copy (see isIgnored).
  readonly ignore: readonly string[]
}

export type StackDefinition = {
  readonly title: string
  readonly summary: string
  readonly slot: string
  // Tools beyond the frame's. init checks every stack's at the start and stops if one is missing,
  // whichever stack the user picks.
  readonly tools: readonly ToolSpec[]
  // Environment for the commands init runs for this stack.
  readonly env?: Readonly<Record<string, string>>
  // Kebab-case project names this skeleton cannot take, beyond the ends' own package names.
  readonly reservedNames?: readonly string[]
  // The ecosystem of this stack's version files, when the frame's does not read them.
  readonly packages?: PackageSource
  // Lines for the frame's placeholders (FrameDefinition.fills), such as this stack's catalog entries.
  readonly fills?: Readonly<Record<string, string>>
  // Globs from the slot that Claude Code may change only after the user agrees; one that starts
  // with / is from the project root, for a file of root/. One that starts with **/ also guards files
  // that do not exist yet.
  readonly protected: readonly string[]
  // Like FrameDefinition.packageCommands, for this stack's own package tools.
  readonly packageCommands?: readonly string[]
  // Build and test output this skeleton may hold locally, beyond the frame's (see isIgnored).
  readonly ignore?: readonly string[]
  readonly test: string
  // This end's dev server, for `just dev`, which starts the development database first.
  readonly dev: string
  // Every core has one: the core holds the database.
  readonly migration?: Migration
  // Every core has one, for the web tests.
  readonly testServer?: TestServer
  readonly install: readonly string[]
  readonly verify: readonly Check[]
  // Like FrameDefinition.audit, for the packages the frame's commands do not reach.
  readonly audit?: readonly string[]
  // Pieces of specs/truth/techstack.md (frame/techstack.template.md).
  readonly techstack: {
    readonly bdd: string
    readonly end: string
    readonly features: string
    readonly section: string
    readonly data: readonly string[]
    readonly tests: readonly string[]
    readonly toolchain: readonly string[]
  }
}

export type Frame = FrameDefinition & { readonly skeleton: string; readonly rules: string }

export type Stack = StackDefinition & {
  readonly end: string
  readonly id: string
  readonly skeleton: string
  readonly root: string
  readonly rules: string
}

const FRAME = 'frame'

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

// frame.ts and stack.ts are only type-checked by an editor; Node strips the types, so the shapes are
// checked here.
const frameProblems = (frame: Partial<FrameDefinition> | undefined): readonly string[] =>
  failed({
    tools: Array.isArray(frame?.tools),
    packages: Array.isArray(frame?.packages) && frame.packages.every(isPackageSource),
    fills: isTextList(frame?.fills),
    install: isTextList(frame?.install),
    verify: isChecks(frame?.verify),
    audit: isCommandList(frame?.audit),
    // Already from the project root: a leading / would make an absolute path of the rule.
    protected: isTextList(frame?.protected) && !(frame?.protected ?? []).some((glob) => glob.startsWith('/')),
    packageCommands: isTextList(frame?.packageCommands),
    protectedCommands: isTextList(frame?.protectedCommands),
    ignore: isTextList(frame?.ignore),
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

const stackProblems = (
  stack: Partial<StackDefinition> | undefined,
  fills: readonly string[],
  end: string,
): readonly string[] => {
  const { techstack } = stack ?? {}
  return failed({
    title: isText(stack?.title),
    summary: isText(stack?.summary),
    slot: isText(stack?.slot),
    tools: Array.isArray(stack?.tools),
    env: stack?.env === undefined || isTextMap(stack.env),
    reservedNames: stack?.reservedNames === undefined || isTextList(stack.reservedNames),
    packages: stack?.packages === undefined || isPackageSource(stack.packages),
    fills: stack?.fills === undefined || (isTextMap(stack.fills) && Object.keys(stack.fills).every((k) => fills.includes(k))),
    protected: isTextList(stack?.protected),
    packageCommands: stack?.packageCommands === undefined || isTextList(stack.packageCommands),
    ignore: stack?.ignore === undefined || isTextList(stack.ignore),
    test: isText(stack?.test),
    dev: isText(stack?.dev),
    migration: end === 'core' ? isMigration(stack?.migration) : stack?.migration === undefined || isMigration(stack.migration),
    testServer: end === 'core' ? isTestServer(stack?.testServer) : stack?.testServer === undefined,
    install: isTextList(stack?.install),
    verify: isChecks(stack?.verify),
    audit: stack?.audit === undefined || isCommandList(stack.audit),
    'techstack.bdd': isText(techstack?.bdd),
    'techstack.end': isText(techstack?.end),
    'techstack.features': isText(techstack?.features),
    'techstack.section': isText(techstack?.section),
    'techstack.data': isTextList(techstack?.data),
    'techstack.tests': isTextList(techstack?.tests),
    'techstack.toolchain': isTextList(techstack?.toolchain),
  })
}

// Whether a skeleton path ('/'-separated, from the skeleton root) is output by these patterns: one
// without '/' matches a name at any depth, one with '/' the path from the root. Case does not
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

export const loadFrame = async (stacksDir: string): Promise<Frame> => {
  const dir = join(stacksDir, FRAME)
  const frame = (await definitionOf(join(dir, 'frame.ts'))) as FrameDefinition
  const problems = frameProblems(frame)
  if (problems.length > 0) throw new Error(`stacks/frame/frame.ts 的欄位缺少或寫錯：${problems.join('、')}`)
  return { ...frame, skeleton: join(dir, 'skeleton'), rules: join(dir, 'rules') }
}

export const loadStacks = async (stacksDir: string, frame: Frame): Promise<readonly Stack[]> => {
  const ends = subdirs(stacksDir).filter((end) => end !== FRAME)
  const dirs = ends.flatMap((end) => subdirs(join(stacksDir, end)).map((id) => ({ end, id })))
  return Promise.all(
    dirs.map(async ({ end, id }) => {
      const dir = join(stacksDir, end, id)
      const stack = (await definitionOf(join(dir, 'stack.ts'))) as StackDefinition
      const problems = stackProblems(stack, frame.fills, end)
      if (problems.length > 0) {
        throw new Error(`stacks/${end}/${id}/stack.ts 的欄位缺少或寫錯：${problems.join('、')}`)
      }
      return { ...stack, end, id, skeleton: join(dir, 'skeleton'), root: join(dir, 'root'), rules: join(dir, 'rules') }
    }),
  )
}

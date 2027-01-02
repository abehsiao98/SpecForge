// The fixed part of /new-project. The skill asks the user the questions; this script does the rest.
//
//   node new-project.ts probe                                every stack and its tools, as JSON
//   node new-project.ts names <title> [--name <kebab-name>]  the names derived from the project title
//   node new-project.ts create <title> --<end> <id> … [--name <kebab-name>] [--dir <path>]
//
// `create` copies the modules (every area of stacks/ and the languages the project uses), the chosen
// stacks and their norms, fills in the project names and the exact versions the
// modules and the stacks pin, writes the justfile recipes, techstack.md, PREREQUISITES.md,
// .claude/settings.json and the migration report's rules (tools/migrations.json), installs, runs
// every check and, in a directory that was not a git repository yet, makes the first commit. A
// directory inside someone else's repository is refused, by `probe` as well. A create after one that
// did not finish starts over. What differs between stacks or ecosystems comes from stacks/ (see
// stacks/registry.ts).

import { spawnSync } from 'node:child_process'
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  type Check,
  isIgnored,
  loadModules,
  loadStacks,
  type Module,
  modulesFor,
  type PackageSource,
  type Stack,
  type ToolSpec,
} from '../../../stacks/registry.ts'

const STACKS = fileURLToPath(new URL('../../../stacks/', import.meta.url))
const PLACEHOLDER = /\{\{[A-Z][A-Z0-9_]*\}\}/

// ── Tools ──────────────────────────────────────────────────────────────────────────────────────

type ToolStatus = {
  readonly id: string
  readonly label: string
  readonly ok: boolean
  readonly found?: string
  readonly need?: string
  readonly install: string
}

const parts = (version: string): readonly number[] => version.split('.').map(Number)

const compareVersions = (a: string, b: string): number => {
  const [x, y] = [parts(a), parts(b)]
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const diff = (x[i] ?? 0) - (y[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

const accepts = (spec: ToolSpec, version: string): boolean =>
  (spec.major === undefined || parts(version)[0] === spec.major) &&
  (spec.min === undefined || compareVersions(version, spec.min) >= 0)

const needOf = (spec: ToolSpec): string | undefined => {
  if (spec.major !== undefined) return `${spec.major}.x`
  return spec.min === undefined ? undefined : `>= ${spec.min}`
}

const checkTool = (spec: ToolSpec): ToolStatus => {
  const result = spawnSync(spec.probe, { shell: true, encoding: 'utf8' })
  const versions =
    result.status === 0
      ? [...`${result.stdout}`.matchAll(/\d+\.\d+\.\d+/g)].map((m) => m[0]).sort(compareVersions)
      : []
  const usable = versions.filter((v) => accepts(spec, v))
  const found = usable.at(-1) ?? versions.at(-1)
  const need = needOf(spec)
  return {
    id: spec.id,
    label: spec.label,
    ok: usable.length > 0,
    ...(found === undefined ? {} : { found }),
    ...(need === undefined ? {} : { need }),
    install: spec.install,
  }
}

const toolsOf = (modules: readonly Module[], stacks: readonly Stack[]): readonly ToolSpec[] => {
  const tools = [...modules.flatMap((m) => m.tools ?? []), ...stacks.flatMap((s) => s.tools)]
  return [...new Map(tools.map((tool) => [tool.id, tool])).values()]
}

const endsOf = (stacks: readonly Stack[]): readonly string[] => [...new Set(stacks.map((s) => s.end))].sort()

// Every stack counts, chosen or not, so a name `names` accepts is never refused later by `create`.
const reservedNames = (stacks: readonly Stack[]): readonly string[] => [
  ...new Set([...endsOf(stacks), ...stacks.flatMap((s) => s.reservedNames ?? [])]),
]

// new-project needs the tools of every stack, chosen or not, so a missing one stops it before the
// user picks.
const probe = (modules: readonly Module[], stacks: readonly Stack[]): void => {
  refuseOuterRepo(process.cwd())
  const tools = toolsOf(modules, stacks).map(checkTool)
  const ends = endsOf(stacks).map((end) => ({
    end,
    stacks: stacks.filter((s) => s.end === end).map((s) => ({ id: s.id, title: s.title, summary: s.summary })),
  }))
  console.log(JSON.stringify({ tools, ends }, null, 2))
}

// ── Package versions ───────────────────────────────────────────────────────────────────────────
// Stacks write exact versions and new-project copies them. These find which files hold versions and
// guard that none still carries a range; new versions come only from the upgrade-stacks skill.

type Output = { readonly path: string; readonly text: string }

// Every source the modules and the stacks know, used or not: a version file no source reads would
// reach the project unchecked.
const sourcesOf = (modules: readonly Module[], stacks: readonly Stack[]): readonly PackageSource[] => [
  ...new Set([...modules.flatMap((m) => m.packages ?? []), ...stacks.flatMap((s) => s.packages ?? [])]),
]

// Any dependency still written as a range, as "path：name spec": new-project's guard that the stacks
// pinned every version.
const unpinned = (outputs: readonly Output[], sources: readonly PackageSource[], root: string): readonly string[] =>
  outputs.flatMap(({ path, text }) =>
    sources
      .filter((source) => source.holds(path))
      .flatMap((source) => source.ranges(path, text))
      .map(([name, spec]) => `${relative(root, path).replaceAll('\\', '/')}：${name} ${spec}`),
  )

// ── Names ──────────────────────────────────────────────────────────────────────────────────────

type Names = {
  readonly title: string
  readonly description: string
  readonly name: string
  readonly namespace: string
  readonly dbName: string
}

// The title lands in JSX, a TS string and a double-quoted YAML string.
const UNSAFE_IN_TITLE = /["'`\\{}<>\r\n]/
const KEBAB = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/

// `reserved`: names the project cannot take, such as an end's own package name (core, web).
const LONGEST_NAME = 40

const deriveNames = (rawTitle: string, rawName?: string, reserved: readonly string[] = []): Names => {
  const title = rawTitle.trim()
  if (title === '') throw new Error('專案名稱不可為空。')
  if (UNSAFE_IN_TITLE.test(title)) {
    throw new Error('專案名稱不可含 " \' ` \\ { } < > 或換行。')
  }
  const name =
    rawName ??
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  if (!KEBAB.test(name)) {
    throw new Error(
      rawName === undefined
        ? `無法從「${title}」衍生英文代號，請另給一個（小寫英文開頭，例如 my-shop），以 --name 傳入。`
        : `英文代號「${name}」不合格：需小寫英文開頭，只含小寫英數與 -（例如 my-shop）。`,
    )
  }
  // Longer, and the lint wraps some of the template's lines in another way (scripts/real-run.ts tries it).
  if (name.length > LONGEST_NAME) {
    throw new Error(`英文代號「${name}」太長：最多 ${LONGEST_NAME} 個字，請另給一個，以 --name 傳入。`)
  }
  if (reserved.includes(name)) {
    throw new Error(`英文代號不可是 ${reserved.join('、')}（骨架已用這些名稱），請另給一個，以 --name 傳入。`)
  }
  const namespace = name
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')
  return {
    title,
    description: `${title} Platform`,
    name,
    namespace,
    dbName: `${name.replaceAll('-', '_')}_dev`,
  }
}

// The business's time zone (techstack.md): a project constant, which the core, the web and the
// design must all read alike.
const BUSINESS_TIME_ZONE = 'Asia/Taipei'

const projectValues = (names: Names): Readonly<Record<string, string>> => ({
  PROJECT_TITLE: names.title,
  PROJECT_DESCRIPTION: names.description,
  PROJECT_NAME: names.name,
  PROJECT_NAMESPACE: names.namespace,
  PROJECT_DB_NAME: names.dbName,
  BUSINESS_TIME_ZONE,
})

// ── Assembly ───────────────────────────────────────────────────────────────────────────────────

// A placeholder alone on its line gives each line of its value that line's indentation, and an empty
// value takes the line away; anywhere else the value goes in as it is.
const fill = (text: string, values: Readonly<Record<string, string>>): string =>
  text
    .replace(/^([ \t]*)\{\{([A-Z][A-Z0-9_]*)\}\}[ \t]*(\r?\n|$)/gm, (line, indent: string, key: string, end: string) => {
      const value = values[key]
      if (value === undefined) return line
      if (value === '') return ''
      return `${value
        .split('\n')
        .map((part) => (part === '' ? part : `${indent}${part}`))
        .join('\n')}${end}`
    })
    .replace(/\{\{([A-Z][A-Z0-9_]*)\}\}/g, (match, key: string) => values[key] ?? match)

// The lines the modules and then the stacks add to the modules' placeholders, each in its order.
const fillValues = (modules: readonly Module[], stacks: readonly Stack[]): Readonly<Record<string, string>> =>
  Object.fromEntries(
    modules
      .flatMap((m) => m.placeholders ?? [])
      .map((key) => [key, [...modules, ...stacks].flatMap((x) => (x.fills?.[key] === undefined ? [] : [x.fills[key]])).join('\n')]),
  )

const justRecipes = (stacks: readonly Stack[]): string => {
  const perEnd = stacks.map((s) => `# Run the baseline tests (specs/baseline/) of the ${s.end} end\ntest-${s.end}:\n    ${s.test}`)
  const all = `# Run the baseline tests of all ends\ntest-all: ${stacks.map((s) => `test-${s.end}`).join(' ')}`
  return [...perEnd, all].join('\n\n')
}

const devRecipes = (stacks: readonly Stack[]): string =>
  stacks.map((s) => `# Run the ${s.end} end's dev server\ndev-${s.end}:\n    ${s.dev}`).join('\n\n')

// The core's test server for `just core-for-tests`. Each variable is a parameter with a default,
// which just exports to the command. The values hold the project's names, which fill does not reach
// inside the values it puts in.
const coreForTests = (stacks: readonly Stack[], names: Names): Readonly<Record<string, string>> => {
  const server = stacks.find((s) => s.testServer !== undefined)?.testServer
  return {
    CORE_TEST_ENV: Object.entries(server?.env ?? {})
      .map(([name, value]) => `$${name}='${fill(value, projectValues(names))}'`)
      .join(' '),
    CORE_TEST_RUN: fill(server?.run ?? '', projectValues(names)),
  }
}

// `just check` runs what new-project runs to verify a new project.
const checks = (modules: readonly Module[], stacks: readonly Stack[]): readonly Check[] => [
  ...modules.flatMap((m) => m.verify ?? []),
  ...stacks.flatMap((s) => s.verify),
]

// Fills the techstack template. A row placeholder stands alone on its line: with no rows the line
// goes, and a table left with only its header goes together with its ### heading.
const renderTechstack = (template: string, names: Names, modules: readonly Module[], stacks: readonly Stack[]): string => {
  const pieces = stacks.map((s) => s.techstack)
  const values: Record<string, string> = {
    PROJECT_TITLE: names.title,
    BUSINESS_TIME_ZONE,
    ENDS_ANSWER: pieces.map((p) => p.end).join(' + '),
    END_SECTIONS: pieces.map((p) => p.section).join('\n\n'),
  }
  const rows: Record<string, readonly string[]> = {
    DATA_ROWS: pieces.flatMap((p) => p.data),
    TEST_ROWS: pieces.flatMap((p) => p.tests),
    TOOLCHAIN_ROWS: [...modules.flatMap((m) => m.toolchain ?? []), ...pieces.flatMap((p) => p.toolchain)],
  }
  const lines = template
    .replace(/\r\n/g, '\n')
    .split('\n')
    .flatMap((line) => {
      const key = line.trim().match(/^\{\{([A-Z_]+_ROWS)\}\}$/)?.[1]
      return key === undefined ? [line] : [...(rows[key] ?? [])]
    })
  const blocks = lines.join('\n').split(/\n{2,}/)
  const isEmptyTable = (block: string | undefined): boolean =>
    block !== undefined && block.startsWith('|') && block.split('\n').length < 3
  const kept = blocks.filter(
    (block, i) => !isEmptyTable(block) && !(block.startsWith('### ') && isEmptyTable(blocks[i + 1])),
  )
  return fill(kept.join('\n\n'), values)
}

const renderPrerequisites = (tools: readonly ToolSpec[]): string =>
  [
    '# 開發環境前置需求',
    '',
    '> 由 `/new-project` 依本專案選用的 stack 產生。',
    '',
    '| 工具 | 版本 | 安裝方式 | 用途 |',
    '| --- | --- | --- | --- |',
    ...tools.map((t) => `| ${t.label} | ${needOf(t) ?? '最新穩定版'} | ${t.install} | ${t.purpose} |`),
    '',
  ].join('\n')

// Claude Code asks the user before it changes a protected file, runs a command that writes one, or
// runs one that adds or upgrades a package, so the guards and the version list stay as the user set
// them. A Bash rule does not cover the PowerShell tool, which Claude uses on Windows.
const renderSettings = (modules: readonly Module[], stacks: readonly Stack[]): string => {
  const fromRoot = (s: Stack, glob: string): string => (glob.startsWith('/') ? glob.slice(1) : `${s.slot}/${glob}`)
  const globs = [
    ...modules.flatMap((m) => m.protected ?? []),
    ...stacks.flatMap((s) => s.protected.map((glob) => fromRoot(s, glob))),
  ]
  const commands = [
    ...modules.flatMap((m) => [...(m.packageCommands ?? []), ...(m.protectedCommands ?? [])]),
    ...stacks.flatMap((s) => s.packageCommands ?? []),
  ]
  const ask = [...globs.map((glob) => `Edit(/${glob})`), ...commands.flatMap((command) => [`Bash(${command})`, `PowerShell(${command})`])]
  return `${JSON.stringify({ permissions: { ask } }, null, 2)}\n`
}

// tools/migration-report.ts reads each core's migrations from here: the database module's script
// stays the same whatever the stacks, and a RegExp becomes its source and flags.
const renderMigrations = (stacks: readonly Stack[]): string => {
  const rules = stacks.flatMap(({ slot, migration }) =>
    migration === undefined
      ? []
      : [
          {
            slot,
            files: migration.files,
            except: migration.except ?? [],
            ...(migration.until === undefined ? {} : { until: migration.until }),
            risks: migration.risks.map(({ pattern, means }) => ({ source: pattern.source, flags: pattern.flags, means })),
          },
        ],
  )
  return `${JSON.stringify(rules, null, 2)}\n`
}

const RULES = join('.claude', 'rules')

// The modules' norms carry their own `paths:`; a stack's load when Claude Code works on its slot.
const renderRules = (modules: readonly Module[], stacks: readonly Stack[], target: string): readonly Output[] => [
  ...modules.flatMap((m) =>
    filesUnder(m.rules).map((p) => ({ path: join(target, RULES, p), text: readFileSync(join(m.rules, p), 'utf8') })),
  ),
  ...stacks.flatMap((s) =>
    filesUnder(s.rules).map((p) => ({
      path: join(target, RULES, s.end, p),
      text: `---\npaths:\n  - "${s.slot}/**"\n---\n\n${readFileSync(join(s.rules, p), 'utf8')}`,
    })),
  ),
]

// Every file under dir, as '/'-separated paths relative to it, but the output `ignore` names.
const filesUnder = (dir: string, ignore: readonly string[] = [], rel = ''): readonly string[] =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((entry) => {
        const path = rel === '' ? entry : `${rel}/${entry}`
        if (isIgnored(path, ignore)) return []
        return statSync(join(dir, entry)).isDirectory() ? filesUnder(join(dir, entry), ignore, path) : [path]
      })
    : []

type Copy = { readonly from: string; readonly to: string }

// Where each file of the modules and the stacks goes: files/ to the slot, root/ to the project root.
const copiesOf = (modules: readonly Module[], stacks: readonly Stack[], target: string): readonly Copy[] => {
  const ignore = modules.flatMap((m) => m.ignore ?? [])
  return [
    ...modules.map((m) => ({ folders: m, slot: m.slot ?? '', own: [] })),
    ...stacks.map((s) => ({ folders: s, slot: s.slot, own: s.ignore ?? [] })),
  ].flatMap(({ folders: { files, root }, slot, own }) => [
    ...filesUnder(files, [...ignore, ...own]).map((p) => ({ from: join(files, p), to: join(target, slot, p) })),
    ...filesUnder(root, ignore).map((p) => ({ from: join(root, p), to: join(target, p) })),
  ])
}

// ── Commands ───────────────────────────────────────────────────────────────────────────────────

const LOG = join(tmpdir(), `specforge-new-project-${Date.now()}.log`)

const fail = (message: string): never => {
  console.error(`\n✘ ${message}`)
  process.exit(1)
}

type Env = Readonly<Record<string, string>>

// Runs one command in the project; the full output goes to LOG, and on failure its tail is shown.
const run = (command: string, cwd: string, env: Env = {}): string => {
  appendFileSync(LOG, `\n$ ${command}\n`)
  const result = spawnSync(command, {
    cwd,
    shell: true,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, ...env },
  })
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`
  appendFileSync(LOG, output)
  if (result.status !== 0) {
    const tail = output.trimEnd().split('\n').slice(-40).join('\n')
    fail(`\`${command}\` 失敗（結束碼 ${result.status}）：\n${tail}\n\n完整輸出：${LOG}`)
  }
  return output
}

// Test runners colour their summaries when they think they write to a terminal.
const plain = (text: string): string => text.replace(/\x1b\[[0-9;]*m/g, '')

const passedIn = (output: string, pattern: RegExp): number => Number(plain(output).match(pattern)?.[1] ?? 0)

const verify = (check: Check, cwd: string, env?: Env): string => {
  const output = run(check.run, cwd, env)
  if (check.count === undefined) return `${check.run}：通過`
  const passed = passedIn(output, check.count.pattern)
  if (Number.isNaN(passed) || passed < 1) fail(`\`${check.run}\` 沒有跑到任何 scenario 或測試（0 個算失敗）。完整輸出：${LOG}`)
  return `${check.run}：${passed} 個通過`
}

// The repository this directory is only a part of: undefined at the top of one and outside any.
const outerRepo = (directory: string): string | undefined => {
  let there = directory
  while (!existsSync(there) && dirname(there) !== there) there = dirname(there)
  const { status, stdout } = spawnSync('git', ['rev-parse', '--show-toplevel', '--show-prefix'], { cwd: there, encoding: 'utf8' })
  if (status !== 0) return undefined
  const [top, prefix] = stdout.split(/\r?\n/)
  return there === directory && prefix === '' ? undefined : top
}

// A project has a repository of its own: /build-product reads from git what changed, and commits
// whatever the repository holds.
const refuseOuterRepo = (directory: string): void => {
  const top = outerRepo(directory)
  if (top !== undefined) fail(`${directory} 在別的 git repo 裡：${top}。一個產品專案要有自己的 repo，請到外面開一個空的資料夾，在那裡重新執行`)
}

const isGitRepo = (cwd: string): boolean =>
  spawnSync('git rev-parse --is-inside-work-tree', { cwd, shell: true }).status === 0

// A directory outside any git repository gets one, with everything new-project wrote as the first
// commit: /build-product reads what changed in specs/ from git diff. This runs after the checks, so
// a failed run leaves no repository behind to make the next run skip the commit. The project is
// finished by then: a commit that fails is for the user to fix, not a failed run.
const initGit = (cwd: string): string => {
  if (isGitRepo(cwd)) return '✔ 這個資料夾原本就有自己的 git repo，未自動 commit'
  const commands = ['git init', 'git add -A', 'git commit -m "chore: initialize project with specforge"']
  for (const command of commands) {
    const { status, stderr } = spawnSync(command, { cwd, shell: true, encoding: 'utf8' })
    if (status !== 0) {
      return [
        `⚠ 專案建好了，但還沒有第一個 commit：${command} 失敗：${stderr.trim()}`,
        `  處理好之後，在專案目錄依序執行：${commands.join('、')}`,
        '  git 還沒設定使用者的話，先執行 git config --global user.name "<名字>"、git config --global user.email "<email>"',
      ].join('\n')
    }
  }
  return '✔ 已建立 git repo 與第一個 commit'
}

// ── create ─────────────────────────────────────────────────────────────────────────────────────

const choose = (stacks: readonly Stack[], options: ReadonlyMap<string, string>): readonly Stack[] =>
  endsOf(stacks).map((end) => {
    const candidates = stacks.filter((s) => s.end === end)
    const id = options.get(end) ?? (candidates.length === 1 ? candidates[0]?.id : undefined)
    const stack = candidates.find((s) => s.id === id)
    if (stack === undefined) fail(`請以 --${end} 指定 ${end} 的 stack：${candidates.map((s) => s.id).join('、')}`)
    return stack as Stack
  })

const listed = (target: string, paths: readonly string[]): string =>
  paths
    .slice(0, 20)
    .map((p) => `- ${relative(target, p)}`)
    .join('\n')

type Assembly = { readonly verbatim: readonly Copy[]; readonly outputs: readonly Output[] }

// Everything the project gets, before pinning. A file with nothing to fill in or pin is copied byte
// for byte, so images and the like survive.
const assemble = (
  all: readonly Module[],
  stacks: readonly Stack[],
  sources: readonly PackageSource[],
  names: Names,
  target: string,
): Assembly => {
  const modules = modulesFor(all, stacks)
  const values = {
    ...projectValues(names),
    ...fillValues(modules, stacks),
    TEST_RECIPES: justRecipes(stacks),
    ACCEPTANCE_ENV: [
      ...stacks.map((s) => `export ACCEPTANCE_${s.end.toUpperCase()} := '${s.acceptance}'`),
      ...stacks.flatMap(({ mutation }) =>
        mutation === undefined
          ? []
          : [`export ACCEPTANCE_MUTATION := '${mutation.run}'`, `export ACCEPTANCE_MUTATED := '${mutation.code.join(' ')}'`],
      ),
    ].join('\n'),
    DEV_SERVERS: stacks.map((s) => `dev-${s.end}`).join(' '),
    DEV_RECIPES: devRecipes(stacks),
    MIGRATION_COMMAND: stacks.flatMap((s) => s.migration?.add ?? []).join('\n'),
    ...coreForTests(stacks, names),
    CHECK_COMMANDS: checks(modules, stacks)
      .map((check) => check.run)
      .join('\n'),
    // just goes on past a line marked `-` when it fails, and the recipe still succeeds.
    AUDIT_COMMANDS: [...modules.flatMap((m) => m.audit ?? []), ...stacks.flatMap((s) => s.audit ?? [])]
      .map((command) => `-${command}`)
      .join('\n'),
  }
  const copies = copiesOf(modules, stacks, target).map((c) => ({ ...c, text: readFileSync(c.from, 'utf8') }))
  const verbatim = copies.filter((c) => !PLACEHOLDER.test(c.text) && !sources.some((s) => s.holds(c.to)))
  const template = readFileSync(modules.find((m) => m.techstack !== undefined)?.techstack ?? '', 'utf8')
  const outputs = [
      ...copies.filter((c) => !verbatim.includes(c)).map((c) => ({ path: c.to, text: fill(c.text, values) })),
      ...renderRules(modules, stacks, target).map((r) => ({ ...r, text: fill(r.text, projectValues(names)) })),
      { path: join(target, TECHSTACK), text: renderTechstack(template, names, modules, stacks) },
      { path: join(target, 'PREREQUISITES.md'), text: renderPrerequisites(toolsOf(modules, stacks)) },
      { path: join(target, '.claude', 'settings.json'), text: renderSettings(modules, stacks) },
      { path: join(target, 'tools', 'migrations.json'), text: renderMigrations(stacks) },
  ]
  // Two sources for one path would leave whichever new-project writes last. Windows and macOS
  // ignore case.
  const seen = new Set<string>()
  for (const path of [...verbatim.map((c) => c.to), ...outputs.map((o) => o.path)]) {
    const key = path.toLowerCase()
    if (seen.has(key)) throw new Error(`兩個來源都寫到 ${relative(target, path).replaceAll('\\', '/')}`)
    seen.add(key)
  }
  return { verbatim, outputs }
}

// /discuss-requirements and /build-product take a directory with this file for a project, so create
// writes it last, once every check has passed.
const TECHSTACK = join('specs', 'truth', 'techstack.md')

// Holds the paths create wrote until the project is finished.
const UNFINISHED = '.specforge-unfinished.json'

// Nobody has used a project that was not finished: what create wrote of it goes, so that the next one
// starts over, whatever is chosen this time.
const removeUnfinished = (target: string): void => {
  const record = join(target, UNFINISHED)
  if (!existsSync(record)) return
  const written = (JSON.parse(readFileSync(record, 'utf8')) as readonly string[]).map((path) => resolve(target, path))
  for (const path of [...written.filter((p) => p.startsWith(target + sep)), record]) rmSync(path, { recursive: true, force: true, maxRetries: 5 })
}

const create = (shared: readonly Module[], all: readonly Stack[], title: string, options: ReadonlyMap<string, string>): void => {
  const stacks = choose(all, options)
  const modules = modulesFor(shared, stacks)
  const names = deriveNames(title, options.get('name'), reservedNames(all))
  const target = resolve(options.get('dir') ?? '.')
  refuseOuterRepo(target)
  const sources = sourcesOf(shared, all)
  const { verbatim, outputs } = assemble(shared, stacks, sources, names, target)

  removeUnfinished(target)
  // Nothing that exists is overwritten, and a stack's slot must not exist.
  const paths = [...stacks.map((s) => join(target, s.slot)), ...verbatim.map((c) => c.to), ...outputs.map((o) => o.path)]
  const conflicts = paths.filter((p) => existsSync(p))
  if (conflicts.length > 0) fail(`以下檔案或目錄已存在，new-project 不覆寫：\n${listed(target, conflicts)}`)

  const missing = toolsOf(shared, all)
    .map(checkTool)
    .filter((t) => !t.ok)
  if (missing.length > 0) {
    const lines = missing.map((t) => `- ${t.label} ${t.need ?? ''}（目前：${t.found ?? '未安裝或未啟動'}）：${t.install}`)
    fail(`缺少工具：\n${lines.join('\n')}`)
  }

  console.log(`→ 建立 ${names.title}（${names.name}）：${stacks.map((s) => `${s.end}=${s.title}`).join('、')}`)
  mkdirSync(target, { recursive: true })
  const leftovers = outputs.filter((o) => PLACEHOLDER.test(o.text)).map((o) => o.path)
  if (leftovers.length > 0) fail(`模板還有未代入的變數：\n${listed(target, leftovers)}`)
  const ranges = unpinned(outputs, sources, target)
  if (ranges.length > 0) fail(`以下依賴不是精確版號（stack 模板要寫死版本，更新走 upgrade-stacks skill）：\n${ranges.map((r) => `- ${r}`).join('\n')}`)
  const write = ({ path, text }: Output): void => {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }
  const isTechstack = ({ path }: Output): boolean => path === join(target, TECHSTACK)
  writeFileSync(join(target, UNFINISHED), JSON.stringify(paths.map((path) => relative(target, path))))
  outputs.filter((output) => !isTechstack(output)).forEach(write)
  for (const { from, to } of verbatim) {
    mkdirSync(dirname(to), { recursive: true })
    copyFileSync(from, to)
  }

  console.log('→ 安裝依賴')
  const values = projectValues(names)
  for (const command of modules.flatMap((m) => m.install ?? [])) run(fill(command, values), target)
  for (const stack of stacks) for (const command of stack.install) run(fill(command, values), target, stack.env)

  console.log('→ 驗證')
  const results = [
    ...modules.flatMap((m) => m.verify ?? []).map((check) => verify(check, target)),
    ...stacks.flatMap((s) => s.verify.map((check) => verify(check, target, s.env))),
  ]
  outputs.filter(isTechstack).forEach(write)
  rmSync(join(target, UNFINISHED))
  const git = initGit(target)

  console.log(
    [
      '',
      `✔ 專案：${names.title}（${names.name}／${names.namespace}／${names.dbName}）`,
      `✔ stack：${stacks.map((s) => `${s.end}=${s.title}`).join('、')}`,
      ...results.map((r) => `✔ ${r}`),
      git,
      `完整輸出：${LOG}`,
    ].join('\n'),
  )
}

// ── CLI ────────────────────────────────────────────────────────────────────────────────────────

const parseOptions = (args: readonly string[]): { positional: string[]; options: Map<string, string> } => {
  const positional: string[] = []
  const options = new Map<string, string>()
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] ?? ''
    if (!arg.startsWith('--')) {
      positional.push(arg)
      continue
    }
    const value = args[i + 1]
    if (value === undefined) fail(`${arg} 需要一個值`)
    options.set(arg.slice(2), value as string)
    i++
  }
  return { positional, options }
}

const main = async (): Promise<void> => {
  const [command, ...rest] = process.argv.slice(2)
  const { positional, options } = parseOptions(rest)
  try {
    const shared = await loadModules(STACKS)
    const stacks = await loadStacks(STACKS, shared)
    if (command === 'names') {
      console.log(JSON.stringify(deriveNames(positional[0] ?? '', options.get('name'), reservedNames(stacks)), null, 2))
      return
    }
    if (command === 'probe') return probe(shared, stacks)
    if (command === 'create') return create(shared, stacks, positional[0] ?? '', options)
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error))
  }
  fail(
    '用法：node new-project.ts probe | names <title> [--name <kebab>] | create <title> --<end> <id> [--name <kebab>] [--dir <path>]',
  )
}

if (import.meta.main) await main()

export {
  assemble,
  create,
  deriveNames,
  LONGEST_NAME,
  sourcesOf,
  filesUnder,
  fill,
  projectValues,
  justRecipes,
  passedIn,
  renderMigrations,
  renderSettings,
  renderTechstack,
  STACKS,
  unpinned,
}

// The fixed part of /specforge:init. The skill asks the user the questions; this script does the rest.
//
//   node init.ts probe                                  tools of every stack, as JSON
//   node init.ts names <title> [--name <kebab-name>]    the names derived from the project title
//   node init.ts create <title> --<end> <id> … [--name <kebab-name>] [--dir <path>]
//   node init.ts outdated                               for maintainers: releases newer than the stacks allow
//
// `create` copies the frame, the chosen skeletons and their norms, fills in the project names, pins
// every package range to the newest release inside it, writes the justfile recipes, techstack.md,
// PREREQUISITES.md and .claude/settings.json, installs, runs every check and, in a directory that was
// not a git repository yet, makes the first commit. What differs between stacks or ecosystems comes
// from stacks/ (see stacks/registry.ts).

import { spawnSync } from 'node:child_process'
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  type Check,
  type Frame,
  isIgnored,
  loadFrame,
  loadStacks,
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

const uniqueTools = (tools: readonly ToolSpec[]): readonly ToolSpec[] => [
  ...new Map(tools.map((tool) => [tool.id, tool])).values(),
]

const endsOf = (stacks: readonly Stack[]): readonly string[] => [...new Set(stacks.map((s) => s.end))].sort()

// Every stack counts, chosen or not, so a name `names` accepts is never refused later by `create`.
const reservedNames = (stacks: readonly Stack[]): readonly string[] => [
  ...new Set([...endsOf(stacks), ...stacks.flatMap((s) => s.reservedNames ?? [])]),
]

const probe = (frame: Frame, stacks: readonly Stack[]): void => {
  const statuses = new Map<string, ToolStatus>()
  const status = (tool: ToolSpec): ToolStatus => {
    const known = statuses.get(tool.id) ?? checkTool(tool)
    statuses.set(tool.id, known)
    return known
  }
  const common = frame.tools.map(status)
  const ends = endsOf(stacks).map((end) => ({
    end,
    stacks: stacks
      .filter((s) => s.end === end)
      .map((s) => {
        const missing = s.tools.map(status).filter((t) => !t.ok)
        return { id: s.id, title: s.title, summary: s.summary, ok: missing.length === 0, missing }
      }),
  }))
  console.log(JSON.stringify({ common, ends }, null, 2))
}

// ── Package versions ───────────────────────────────────────────────────────────────────────────
// Each ecosystem's source finds the ranges of its files; the newest stable release inside a range
// replaces it, and a newer release outside the range is reported: the stack has not caught up yet.

type Output = { readonly path: string; readonly text: string }

type Pinned = { readonly files: readonly Output[]; readonly newer: readonly string[] }

// Every source the frame and the stacks know, chosen or not: a version file no source reads would
// reach the project with its ranges unpinned and unchecked.
const sourcesOf = (frame: Frame, stacks: readonly Stack[]): readonly PackageSource[] => [
  ...new Set([...frame.packages, ...stacks.flatMap((s) => (s.packages === undefined ? [] : [s.packages]))]),
]

// The highest stable release by number: registries list versions in publish order, so a patch to
// an older line (react 19.1.10, published after 19.3.1) can come last.
const highestRelease = (versions: readonly string[]): string | undefined =>
  versions.filter((v) => /^\d+(\.\d+)*$/.test(v)).toSorted(compareVersions).at(-1)

// Runs `task` over `items` with at most `limit` running at once; results keep the order of items.
const mapLimited = async <T, R>(items: readonly T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> => {
  const results: R[] = []
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const index = next++
      results[index] = await task(items[index] as T)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

const pinVersions = async (files: readonly Output[], sources: readonly PackageSource[], cwd: string): Promise<Pinned> => {
  const sourceOf = (path: string): PackageSource | undefined => sources.find((s) => s.holds(path))
  const keyOf = (source: PackageSource, name: string, range: string): string =>
    `${sources.indexOf(source)} ${name}@${range}`
  const wanted = new Map<string, { source: PackageSource; name: string; range: string }>()
  for (const { path, text } of files) {
    const source = sourceOf(path)
    source?.rewrite(path, text, (name, range) => {
      wanted.set(keyOf(source, name, range), { source, name, range })
      return undefined
    })
  }
  const found = await mapLimited([...wanted], 8, async ([key, { source, name, range }]) => {
    const where = `${name}（${range}）`
    const releases = await source.releases(name, range, cwd).catch((error: unknown) => {
      throw new Error(`查不到 ${where} 的版本（需要網路）：${error instanceof Error ? error.message : error}`)
    })
    const version = highestRelease(releases.inRange)
    if (version === undefined) throw new Error(`${where} 沒有穩定版`)
    const newest = highestRelease(releases.all)
    const newer =
      newest !== undefined && compareVersions(newest, version) > 0
        ? `${name}：範圍 ${range} 鎖定 ${version}，最新 ${newest}`
        : undefined
    return { key, version, newer }
  })
  const exact = new Map(found.map((f) => [f.key, f.version]))
  appendFileSync(LOG, `versions ${JSON.stringify(Object.fromEntries(exact), null, 2)}\n`)
  return {
    files: files.map((file) => {
      const source = sourceOf(file.path)
      if (source === undefined) return file
      return { ...file, text: source.rewrite(file.path, file.text, (name, range) => exact.get(keyOf(source, name, range))) }
    }),
    newer: found.flatMap((f) => (f.newer === undefined ? [] : [f.newer])),
  }
}

// The dependencies still written as a range after pinning, as "path：name spec".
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

const nameValues = (names: Names): Readonly<Record<string, string>> => ({
  PROJECT_TITLE: names.title,
  PROJECT_DESCRIPTION: names.description,
  PROJECT_NAME: names.name,
  PROJECT_NAMESPACE: names.namespace,
  PROJECT_DB_NAME: names.dbName,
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

// The lines each stack adds to the frame's placeholders, in the order of the stacks.
const fillValues = (frame: Frame, stacks: readonly Stack[]): Readonly<Record<string, string>> =>
  Object.fromEntries(
    frame.fills.map((key) => [key, stacks.flatMap((s) => (s.fills?.[key] === undefined ? [] : [s.fills[key]])).join('\n')]),
  )

const justRecipes = (stacks: readonly Stack[]): string => {
  const perEnd = stacks.map((s) => `# Run BDD tests of the ${s.end} end\ntest-${s.end}:\n    ${s.test}`)
  const all = `# Run BDD tests of all ends\ntest-all: ${stacks.map((s) => `test-${s.end}`).join(' ')}`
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
      .map(([name, value]) => `$${name}='${fill(value, nameValues(names))}'`)
      .join(' '),
    CORE_TEST_RUN: fill(server?.run ?? '', nameValues(names)),
  }
}

// `just check` runs what init runs to verify a new project.
const checks = (frame: Frame, stacks: readonly Stack[]): readonly Check[] => [
  ...frame.verify,
  ...stacks.flatMap((s) => s.verify),
]

// Fills the techstack template. A row placeholder stands alone on its line: with no rows the line
// goes, and a table left with only its header goes together with its ### heading.
const renderTechstack = (template: string, names: Names, stacks: readonly Stack[]): string => {
  const pieces = stacks.map((s) => s.techstack)
  const values: Record<string, string> = {
    PROJECT_TITLE: names.title,
    BDD_ANSWER: pieces.map((p) => p.bdd).join('；'),
    ENDS_ANSWER: pieces.map((p) => p.end).join(' + '),
    FEATURE_OWNERSHIP: `${pieces.map((p) => p.features).join('，')}。`,
    END_SECTIONS: pieces.map((p) => p.section).join('\n\n'),
  }
  const rows: Record<string, readonly string[]> = {
    DATA_ROWS: pieces.flatMap((p) => p.data),
    TEST_ROWS: pieces.flatMap((p) => p.tests),
    TOOLCHAIN_ROWS: pieces.flatMap((p) => p.toolchain),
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
    '> 由 `/specforge:init` 依本專案選用的 stack 產生。',
    '',
    '| 工具 | 版本 | 安裝方式 | 用途 |',
    '| --- | --- | --- | --- |',
    ...tools.map((t) => `| ${t.label} | ${needOf(t) ?? '最新穩定版'} | ${t.install} | ${t.purpose} |`),
    '',
  ].join('\n')

// Claude Code asks the user before it changes a protected file or runs a command that adds or
// upgrades a package, so the guards and the version list stay as the user set them. A Bash rule does
// not cover the PowerShell tool, which Claude uses on Windows.
const renderSettings = (frame: Frame, stacks: readonly Stack[]): string => {
  const fromRoot = (s: Stack, glob: string): string => (glob.startsWith('/') ? glob.slice(1) : `${s.slot}/${glob}`)
  const globs = [...frame.protected, ...stacks.flatMap((s) => s.protected.map((glob) => fromRoot(s, glob)))]
  const commands = [...frame.packageCommands, ...stacks.flatMap((s) => s.packageCommands ?? [])]
  const ask = [...globs.map((glob) => `Edit(/${glob})`), ...commands.flatMap((command) => [`Bash(${command})`, `PowerShell(${command})`])]
  return `${JSON.stringify({ permissions: { ask } }, null, 2)}\n`
}

const RULES = join('.claude', 'rules')

// The frame's norms carry their own `paths:`; a stack's load when Claude Code works on its slot.
const renderRules = (frame: Frame, stacks: readonly Stack[], target: string): readonly Output[] => [
  ...filesUnder(frame.rules).map((p) => ({ path: join(target, RULES, p), text: readFileSync(join(frame.rules, p), 'utf8') })),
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

// Where each file of the frame, the stacks' skeletons and their root/ goes.
const copiesOf = (frame: Frame, stacks: readonly Stack[], target: string): readonly Copy[] => [
  ...filesUnder(frame.skeleton, frame.ignore).map((p) => ({ from: join(frame.skeleton, p), to: join(target, p) })),
  ...stacks.flatMap((s) => [
    ...filesUnder(s.skeleton, [...frame.ignore, ...(s.ignore ?? [])]).map((p) => ({ from: join(s.skeleton, p), to: join(target, s.slot, p) })),
    ...filesUnder(s.root, frame.ignore).map((p) => ({ from: join(s.root, p), to: join(target, p) })),
  ]),
]

// ── Commands ───────────────────────────────────────────────────────────────────────────────────

const LOG = join(tmpdir(), `specforge-init-${Date.now()}.log`)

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

const isGitRepo = (cwd: string): boolean =>
  spawnSync('git rev-parse --is-inside-work-tree', { cwd, shell: true }).status === 0

// A directory outside any git repository gets one, with everything init wrote as the first commit:
// /build reads what changed in specs/ from git diff. This runs after the checks, so a failed run
// leaves no repository behind to make the next run skip the commit.
const initGit = (cwd: string): string => {
  if (isGitRepo(cwd)) return '✔ 目錄原本就在 git repo 裡，未自動 commit'
  run('git init', cwd)
  run('git add -A', cwd)
  const commit = spawnSync('git commit -q -m "chore: initialize project with specforge"', {
    cwd,
    shell: true,
    encoding: 'utf8',
  })
  if (commit.status === 0) return '✔ 已建立 git repo 與第一個 commit'
  return [
    `⚠ 已建立 git repo，但第一個 commit 失敗：${`${commit.stderr}`.trim()}`,
    '  常見原因是 git 還沒設定使用者。設定好後，在專案目錄執行 git commit -m "chore: initialize project with specforge"：',
    '  git config --global user.name "<名字>"',
    '  git config --global user.email "<email>"',
  ].join('\n')
}

const newerReport = (header: string, newer: readonly string[]): readonly string[] =>
  newer.length === 0 ? [] : [`ℹ ${header}`, ...newer.map((n) => `  - ${n}`)]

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
  frame: Frame,
  stacks: readonly Stack[],
  sources: readonly PackageSource[],
  names: Names,
  target: string,
): Assembly => {
  const values = {
    ...nameValues(names),
    ...fillValues(frame, stacks),
    TEST_RECIPES: justRecipes(stacks),
    DEV_SERVERS: stacks.map((s) => `dev-${s.end}`).join(' '),
    DEV_RECIPES: devRecipes(stacks),
    MIGRATION_COMMAND: stacks.flatMap((s) => s.migration ?? []).join('\n'),
    ...coreForTests(stacks, names),
    CHECK_COMMANDS: checks(frame, stacks)
      .map((check) => check.run)
      .join('\n'),
  }
  const copies = copiesOf(frame, stacks, target).map((c) => ({ ...c, text: readFileSync(c.from, 'utf8') }))
  const verbatim = copies.filter((c) => !PLACEHOLDER.test(c.text) && !sources.some((s) => s.holds(c.to)))
  const template = readFileSync(join(dirname(frame.skeleton), 'techstack.template.md'), 'utf8')
  const outputs = [
      ...copies.filter((c) => !verbatim.includes(c)).map((c) => ({ path: c.to, text: fill(c.text, values) })),
      ...renderRules(frame, stacks, target).map((r) => ({ ...r, text: fill(r.text, nameValues(names)) })),
      { path: join(target, 'specs', 'truth', 'techstack.md'), text: renderTechstack(template, names, stacks) },
      { path: join(target, 'PREREQUISITES.md'), text: renderPrerequisites(uniqueTools([...frame.tools, ...stacks.flatMap((s) => s.tools)])) },
      { path: join(target, '.claude', 'settings.json'), text: renderSettings(frame, stacks) },
  ]
  // Two sources for one path would leave whichever init writes last. Windows and macOS ignore case.
  const seen = new Set<string>()
  for (const path of [...verbatim.map((c) => c.to), ...outputs.map((o) => o.path)]) {
    const key = path.toLowerCase()
    if (seen.has(key)) throw new Error(`兩個來源都寫到 ${relative(target, path).replaceAll('\\', '/')}`)
    seen.add(key)
  }
  return { verbatim, outputs }
}

const create = async (frame: Frame, all: readonly Stack[], title: string, options: ReadonlyMap<string, string>): Promise<void> => {
  const stacks = choose(all, options)
  const names = deriveNames(title, options.get('name'), reservedNames(all))
  const target = resolve(options.get('dir') ?? '.')
  const sources = sourcesOf(frame, all)
  const { verbatim, outputs } = assemble(frame, stacks, sources, names, target)

  // Nothing that exists is overwritten, and a stack's slot must not exist.
  const paths = [...stacks.map((s) => join(target, s.slot)), ...verbatim.map((c) => c.to), ...outputs.map((o) => o.path)]
  const conflicts = paths.filter((p) => existsSync(p))
  if (conflicts.length > 0) fail(`以下檔案或目錄已存在，init 不覆寫：\n${listed(target, conflicts)}`)

  const missing = uniqueTools([...frame.tools, ...stacks.flatMap((s) => s.tools)])
    .map(checkTool)
    .filter((t) => !t.ok)
  if (missing.length > 0) {
    const lines = missing.map((t) => `- ${t.label} ${t.need ?? ''}（目前：${t.found ?? '未安裝或未啟動'}）：${t.install}`)
    fail(`缺少工具：\n${lines.join('\n')}`)
  }

  console.log(`→ 建立 ${names.title}（${names.name}）：${stacks.map((s) => `${s.end}=${s.title}`).join('、')}`)
  console.log('→ 查詢套件版本')
  mkdirSync(target, { recursive: true })
  const pinned = await pinVersions(outputs, sources, target)
  const leftovers = pinned.files.filter((o) => PLACEHOLDER.test(o.text)).map((o) => o.path)
  if (leftovers.length > 0) fail(`模板還有未代入的變數：\n${listed(target, leftovers)}`)
  const ranges = unpinned(pinned.files, sources, target)
  if (ranges.length > 0) fail(`以下依賴沒有換成精確版號：\n${ranges.map((r) => `- ${r}`).join('\n')}`)
  for (const { path, text } of pinned.files) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }
  for (const { from, to } of verbatim) {
    mkdirSync(dirname(to), { recursive: true })
    copyFileSync(from, to)
  }

  console.log('→ 安裝依賴')
  const values = nameValues(names)
  for (const command of frame.install) run(fill(command, values), target)
  for (const stack of stacks) for (const command of stack.install) run(fill(command, values), target, stack.env)

  console.log('→ 驗證')
  const results = [
    ...frame.verify.map((check) => verify(check, target)),
    ...stacks.flatMap((s) => s.verify.map((check) => verify(check, target, s.env))),
  ]
  const git = initGit(target)

  console.log(
    [
      '',
      `✔ 專案：${names.title}（${names.name}／${names.namespace}／${names.dbName}）`,
      `✔ stack：${stacks.map((s) => `${s.end}=${s.title}`).join('、')}`,
      ...results.map((r) => `✔ ${r}`),
      git,
      ...newerReport('以下套件有 stack 範圍外的新版本，本專案用範圍內的版本；要用新版得先更新 stack：', pinned.newer),
      `完整輸出：${LOG}`,
    ].join('\n'),
  )
}

// Every stack at once, nothing written: the maintainer's view of which stacks fall behind.
const outdated = async (frame: Frame, stacks: readonly Stack[]): Promise<void> => {
  const sources = sourcesOf(frame, stacks)
  const { outputs } = assemble(frame, stacks, sources, deriveNames('Outdated Check'), process.cwd())
  const { newer } = await pinVersions(outputs, sources, process.cwd())
  const header = '以下套件有 stack 範圍外的新版本（要不要更新 stack 由使用者決定）：'
  console.log(newer.length === 0 ? '✔ 每個套件的最新版都在 stack 的範圍內' : newerReport(header, newer).join('\n'))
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
    const frame = await loadFrame(STACKS)
    const stacks = await loadStacks(STACKS, frame)
    if (command === 'names') {
      console.log(JSON.stringify(deriveNames(positional[0] ?? '', options.get('name'), reservedNames(stacks)), null, 2))
      return
    }
    if (command === 'probe') return probe(frame, stacks)
    if (command === 'create') return await create(frame, stacks, positional[0] ?? '', options)
    if (command === 'outdated') return await outdated(frame, stacks)
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error))
  }
  fail(
    '用法：node init.ts probe | names <title> [--name <kebab>] | create <title> --<end> <id> [--name <kebab>] [--dir <path>] | outdated',
  )
}

if (import.meta.main) await main()

export {
  assemble,
  deriveNames,
  sourcesOf,
  filesUnder,
  fill,
  highestRelease,
  justRecipes,
  passedIn,
  pinVersions,
  renderSettings,
  renderTechstack,
  STACKS,
  unpinned,
}

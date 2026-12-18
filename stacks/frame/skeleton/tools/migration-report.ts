// Lists the migrations added, changed or removed since a commit and, in each, what loses data or needs
// the rows already there seen to first. It only lists, and never fails on what it finds: a change the
// user agreed to is fine, and what becomes of the old rows is theirs to decide.
//   node tools/migration-report.ts [<commit>]   (default HEAD: what is not committed yet)
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'

// One core's migrations, as its stack declares them: init writes them to migrations.json.
export type MigrationRules = {
  readonly slot: string
  readonly files: readonly string[]
  readonly except: readonly string[]
  readonly until?: string
  readonly risks: readonly { readonly source: string; readonly flags: string; readonly means: string }[]
}

export type Change = { readonly path: string; readonly status: 'added' | 'changed' | 'removed' }

const ROOT = fileURLToPath(new URL('..', import.meta.url))

export const isMigration = (path: string, rules: MigrationRules): boolean => {
  const matches = (globs: readonly string[]): boolean =>
    globs.some((glob) => posix.matchesGlob(path, posix.join(rules.slot, glob)))
  return matches(rules.files) && !matches(rules.except)
}

// What in a migration's text loses data or needs the rows already there seen to first.
export const risksIn = (text: string, rules: MigrationRules): readonly string[] => {
  const change = rules.until === undefined ? text : (text.split(rules.until)[0] ?? text)
  return rules.risks.filter((risk) => new RegExp(risk.source, risk.flags).test(change)).map((risk) => risk.means)
}

const STATUS: Readonly<Record<Change['status'], string>> = { added: '新增', changed: '修改', removed: '刪除' }

export const report = (
  changes: readonly Change[],
  rules: readonly MigrationRules[],
  read: (path: string) => string,
): string => {
  const lines = changes.flatMap((change) => {
    const own = rules.find((r) => isMigration(change.path, r))
    if (own === undefined) return []
    const warnings =
      change.status === 'added'
        ? risksIn(read(change.path), own)
        : [`${STATUS[change.status]}已經存在的 migration：套用過的資料庫不會再跑它，兩邊的資料表從此不同`]
    return [
      `${change.path}（${STATUS[change.status]}）`,
      ...(warnings.length === 0 ? ['  沒有刪改資料或要先處理舊資料的寫法'] : warnings.map((w) => `  ⚠ ${w}`)),
    ]
  })
  return lines.length === 0 ? '沒有新增、修改或刪除的 migration。' : lines.join('\n')
}

const git = (args: readonly string[]): string => {
  const result = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', input: '' })
  if (result.status !== 0) throw new Error(`git ${args.join(' ')}：${result.stderr.trim()}`)
  return result.stdout
}

// A repository with no commit yet has no HEAD: everything in it is new, as against an empty tree.
const baseOf = (commit: string): string =>
  commit === 'HEAD' && spawnSync('git', ['rev-parse', '--verify', '--quiet', 'HEAD'], { cwd: ROOT }).status !== 0
    ? git(['hash-object', '-t', 'tree', '--stdin']).trim()
    : commit

// Every file added, changed or removed since the commit, the uncommitted and untracked ones included.
const changesSince = (commit: string): readonly Change[] => {
  // --relative: paths from the project, also when it sits inside a larger repository.
  const fields = git(['diff', '--name-status', '--no-renames', '--relative', '-z', baseOf(commit), '--']).split('\0')
  const tracked = fields.flatMap((status, i): Change[] => {
    const path = fields[i + 1]
    if (i % 2 === 1 || path === undefined || status === '') return []
    return [{ path, status: status === 'A' ? 'added' : status === 'D' ? 'removed' : 'changed' }]
  })
  const untracked = git(['ls-files', '--others', '--exclude-standard', '-z'])
    .split('\0')
    .filter((path) => path !== '')
    .map((path): Change => ({ path, status: 'added' }))
  return [...tracked, ...untracked]
}

if (import.meta.main) {
  const commit = process.argv[2] ?? 'HEAD'
  const rules = JSON.parse(readFileSync(new URL('./migrations.json', import.meta.url), 'utf8')) as MigrationRules[]
  const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8')
  try {
    console.log(`migration（自 ${commit}）：\n${report(changesSince(commit), rules, read)}`)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}

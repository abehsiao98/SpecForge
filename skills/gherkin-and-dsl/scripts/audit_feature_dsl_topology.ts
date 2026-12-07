/**
 * 機械稽核 feature 與 DSL 的模組拓樸及句型唯一匹配。
 *
 * 由 aixbdd 的 `audit_feature_dsl_topology.py` 移植：檢查規則、訊息、排序與 exit code 對齊原版。
 * Node >= 22.18（本專案為 24）可直接執行 .ts；更舊版本改用 `npx tsx`。
 *
 * 用法：node audit_feature_dsl_topology.ts --root <features-root>
 * exit code：0 = 通過（warning 不影響）、1 = 有 error、2 = 參數錯誤。
 */

import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs'
import type { Stats as FsStats } from 'node:fs'
import { homedir } from 'node:os'
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { parseArgs } from 'node:util'

type DslRow = {
  readonly phrase: string
  readonly path: string
  readonly line: number
  readonly scope: string
}

type GherkinStep = {
  readonly text: string
  readonly path: string
  readonly line: number
}

type AuditStats = {
  features: number
  modules: number
  rootRows: number
  moduleRows: number
  steps: number
}

type AuditResult = {
  readonly errors: readonly string[]
  readonly warnings: readonly string[]
  readonly stats: AuditStats
}

type CliOutcome =
  | { readonly kind: 'run'; readonly root: string }
  | { readonly kind: 'exit'; readonly code: number }

const IS_WINDOWS = process.platform === 'win32'

// 對齊 Python `str.isspace()` 與 `re` 的 `\s`；JS 的 `\s` 在 \x1c-\x1f、\x85、﻿ 上與其不同。
const WS = '\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000'
const WS_RUN = new RegExp(`[${WS}]+`, 'u')
const WS_RUN_CAPTURED = new RegExp(`([${WS}]+)`, 'u')
const WS_ONLY = new RegExp(`^[${WS}]+$`, 'u')
const LEADING_WS = new RegExp(`^[${WS}]+`, 'u')
const TRAILING_WS = new RegExp(`[${WS}]+$`, 'u')
// 對齊 Python `str.splitlines()` 的行界。
const LINE_BREAK = new RegExp('\r\n|[\n\v\f\r\x1c-\x1e\x85\u2028\u2029]', 'u')

const STEP_RE = new RegExp(
  `^[${WS}]*(?:Given|When|Then|And|But|\\*|假如|假設|假定|當|那麼|而且|並且|同時|但是)[${WS}]+(.+?)[${WS}]*$`,
  'u',
)
const PLACEHOLDER_RE = /\{[^{}]+\}/gu
const SEPARATOR_CELL_RE = /^:?-{3,}:?$/u
const BACKTICKED_RE = /^`(.+)`$/u
const UNESCAPED_PIPE_RE = /(?<!\\)\|/u
const REGEXP_SYNTAX_RE = /[\\^$.*+?()[\]{}|/]/gu

const pyStrip = (text: string): string => text.replace(LEADING_WS, '').replace(TRAILING_WS, '')

const pyLstrip = (text: string): string => text.replace(LEADING_WS, '')

const normalizeSpaces = (text: string): string =>
  text
    .split(WS_RUN)
    .filter((word) => word !== '')
    .join(' ')

const splitLines = (text: string): string[] => {
  const lines = text.split(LINE_BREAK)
  if (lines.at(-1) === '') lines.pop()
  return lines
}

/** 依 code point 比較字串（Python 的字串排序），而非 JS 預設的 UTF-16 code unit。 */
const compareCodePoints = (left: string, right: string): number => {
  const a = Array.from(left)
  const b = Array.from(right)
  const shared = Math.min(a.length, b.length)
  for (let i = 0; i < shared; i += 1) {
    const ca = a[i]?.codePointAt(0) ?? 0
    const cb = b[i]?.codePointAt(0) ?? 0
    if (ca !== cb) return ca < cb ? -1 : 1
  }
  return a.length - b.length
}

const compareParts = (left: readonly string[], right: readonly string[]): number => {
  const shared = Math.min(left.length, right.length)
  for (let i = 0; i < shared; i += 1) {
    const order = compareCodePoints(left[i] ?? '', right[i] ?? '')
    if (order !== 0) return order
  }
  return left.length - right.length
}

/** 依 pathlib 的路徑排序：逐段比較，Windows 上不分大小寫。 */
const sortPaths = (paths: readonly string[], root: string): string[] => {
  const partsOf = (path: string): string[] => {
    const parts = relative(root, path).split(sep)
    return IS_WINDOWS ? parts.map((part) => part.toLowerCase()) : parts
  }
  return [...paths].sort((a, b) => compareParts(partsOf(a), partsOf(b)))
}

const statOrUndefined = (path: string): FsStats | undefined => {
  try {
    return statSync(path)
  } catch {
    return undefined
  }
}

const isFile = (path: string): boolean => statOrUndefined(path)?.isFile() ?? false

const isDirectory = (path: string): boolean => statOrUndefined(path)?.isDirectory() ?? false

const getOrCreate = <K, V>(map: Map<K, V>, key: K, create: () => V): V => {
  const existing = map.get(key)
  if (existing !== undefined) return existing
  const created = create()
  map.set(key, created)
  return created
}

const relativeDisplay = (path: string, root: string): string => {
  const rel = relative(root, path)
  const outside = rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)
  return outside ? path : rel
}

const formatLocations = (rows: readonly DslRow[], root: string): string =>
  rows.map((row) => `${relativeDisplay(row.path, root)}:${row.line}`).join('、')

const splitMarkdownRow = (line: string): string[] => {
  let text = pyStrip(line)
  if (text.startsWith('|')) text = text.slice(1)
  if (text.endsWith('|') && !text.endsWith('\\|')) text = text.slice(0, -1)
  return text.split(UNESCAPED_PIPE_RE).map(pyStrip)
}

const isSeparatorRow = (cells: readonly string[]): boolean =>
  cells.length > 0 && cells.every((cell) => SEPARATOR_CELL_RE.test(cell.replaceAll(' ', '')))

const isTableLine = (line: string | undefined): boolean => pyLstrip(line ?? '').startsWith('|')

// fatal：無效 UTF-8 與原版一樣視為讀取失敗；UTF-8 BOM 會被略過。
const UTF8 = new TextDecoder('utf-8', { fatal: true })

const readText = (path: string, errors: string[]): string | undefined => {
  try {
    return UTF8.decode(readFileSync(path))
  } catch (error) {
    errors.push(`無法讀取 ${path}: ${error instanceof Error ? error.message : String(error)}`)
    return undefined
  }
}

const parseDsl = (path: string, scope: string, errors: string[]): DslRow[] => {
  const text = readText(path, errors)
  if (text === undefined) return []

  const lines = splitLines(text)
  const rows: DslRow[] = []
  let index = 0
  while (index < lines.length) {
    const line = lines[index] ?? ''
    if (!isTableLine(line)) {
      index += 1
      continue
    }

    const header = splitMarkdownRow(line)
    if (header[0] !== 'DSL 句型') {
      index += 1
      continue
    }

    index += 1
    if (isTableLine(lines[index]) && isSeparatorRow(splitMarkdownRow(lines[index] ?? ''))) {
      index += 1
    }

    while (isTableLine(lines[index])) {
      const cells = splitMarkdownRow(lines[index] ?? '')
      const lineNumber = index + 1
      index += 1
      if (isSeparatorRow(cells) || cells.length === 0) continue

      const match = BACKTICKED_RE.exec(cells[0] ?? '')
      if (match === null) {
        errors.push(`${path}:${lineNumber} 的 DSL 句型欄必須是單一反引號句型`)
        continue
      }
      const phrase = pyStrip((match[1] ?? '').replaceAll('\\|', '|'))
      if (phrase === '') {
        errors.push(`${path}:${lineNumber} 的 DSL 句型不可為空`)
        continue
      }
      rows.push({ phrase, path, line: lineNumber, scope })
    }
  }
  return rows
}

const parseFeature = (path: string, errors: string[]): GherkinStep[] => {
  const text = readText(path, errors)
  if (text === undefined) return []

  return splitLines(text).flatMap((line, index) => {
    const match = STEP_RE.exec(line)
    return match === null ? [] : [{ text: normalizeSpaces(match[1] ?? ''), path, line: index + 1 }]
  })
}

const escapeStatic = (text: string): string =>
  text
    .split(WS_RUN_CAPTURED)
    .map((chunk) => (WS_ONLY.test(chunk) ? `[${WS}]+` : chunk.replace(REGEXP_SYNTAX_RE, '\\$&')))
    .join('')

/** 句型轉 regex：`"{x}"` 只吃引號內文字，其餘 `{x}` 以 lazy 任意字元匹配。 */
const compilePhrase = (phrase: string): RegExp => {
  const normalized = normalizeSpaces(phrase)
  const parts: string[] = []
  let cursor = 0
  for (const placeholder of normalized.matchAll(PLACEHOLDER_RE)) {
    const start = placeholder.index ?? 0
    const end = start + placeholder[0].length
    parts.push(escapeStatic(normalized.slice(cursor, start)))
    const quoted =
      start > 0 && end < normalized.length && normalized[start - 1] === '"' && normalized[end] === '"'
    parts.push(quoted ? '[^"]+' : '.+?')
    cursor = end
  }
  parts.push(escapeStatic(normalized.slice(cursor)))
  return new RegExp(`^${parts.join('')}$`, 'u')
}

const featureNameMatches = (name: string): boolean =>
  (IS_WINDOWS ? name.toLowerCase() : name).endsWith('.feature')

/** 等同 pathlib `rglob("*.feature")`：含隱藏項目，不追蹤 symlink 目錄，略過無法讀取的目錄。 */
const collectFeatures = (dir: string, found: string[] = []): string[] => {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return found
  }
  for (const entry of entries) {
    const full = join(dir, entry.name)
    if (featureNameMatches(entry.name)) found.push(full)
    if (entry.isDirectory()) collectFeatures(full, found)
  }
  return found
}

/** 等同 pathlib 以 `glob` 列出「子目錄下的 dsl.md」並取 `is_file()` 者的目錄名。 */
const listDslModules = (root: string): string[] => {
  let entries
  try {
    entries = readdirSync(root, { withFileTypes: true })
  } catch {
    return []
  }
  return entries
    .filter((entry) => isDirectory(join(root, entry.name)) && isFile(join(root, entry.name, 'dsl.md')))
    .map((entry) => entry.name)
}

const audit = (root: string): AuditResult => {
  const errors: string[] = []
  const warnings: string[] = []
  const stats: AuditStats = { features: 0, modules: 0, rootRows: 0, moduleRows: 0, steps: 0 }

  const rootStat = statOrUndefined(root)
  if (rootStat === undefined) return { errors: [`指定的 features root 不存在：${root}`], warnings, stats }
  if (!rootStat.isDirectory()) return { errors: [`指定的 features root 不是目錄：${root}`], warnings, stats }

  const featurePaths = sortPaths(collectFeatures(root), root)
  stats.features = featurePaths.length
  const featuresByModule = new Map<string, string[]>()

  for (const featurePath of featurePaths) {
    const parts = relative(root, featurePath).split(sep)
    if (parts.length === 1) {
      errors.push(`介面根禁止直接放置 feature：${relativeDisplay(featurePath, root)}`)
      continue
    }
    const moduleName = parts[0] ?? ''
    getOrCreate(featuresByModule, moduleName, () => []).push(featurePath)
    if (parts.length !== 2) {
      errors.push(`feature 必須恰位於一層功能模組：${relativeDisplay(featurePath, root)}`)
    }
  }

  stats.modules = featuresByModule.size
  const rootDsl = join(root, 'dsl.md')
  const rootRows = isFile(rootDsl) ? parseDsl(rootDsl, 'root', errors) : []
  stats.rootRows = rootRows.length

  const allRows: DslRow[] = [...rootRows]
  const modules = [...new Set([...featuresByModule.keys(), ...listDslModules(root)])].sort(compareCodePoints)
  for (const moduleName of modules) {
    const dslPath = join(root, moduleName, 'dsl.md')
    if (!isFile(dslPath)) {
      errors.push(`含 feature 的模組缺少 dsl.md：${moduleName}/dsl.md`)
      continue
    }
    const rows = parseDsl(dslPath, moduleName, errors)
    allRows.push(...rows)
    stats.moduleRows += rows.length
  }

  const rowsByPhrase = new Map<string, DslRow[]>()
  for (const row of allRows) getOrCreate(rowsByPhrase, row.phrase, () => []).push(row)
  const phraseGroups = [...rowsByPhrase.entries()].sort(([a], [b]) => compareCodePoints(a, b))
  for (const [phrase, rows] of phraseGroups) {
    if (rows.length > 1) {
      errors.push(`DSL 句型 \`${phrase}\` 有多個權威位置：${formatLocations(rows, root)}`)
    }
  }

  const compiledRows = allRows.map((row) => ({ row, pattern: compilePhrase(row.phrase) }))
  const rootUsage = new Map<DslRow, Set<string>>()
  const moduleGroups = [...featuresByModule.entries()].sort(([a], [b]) => compareCodePoints(a, b))

  for (const [moduleName, paths] of moduleGroups) {
    const allowedRows = compiledRows.filter(({ row }) => row.scope === 'root' || row.scope === moduleName)
    for (const featurePath of paths) {
      const steps = parseFeature(featurePath, errors)
      stats.steps += steps.length
      for (const step of steps) {
        const matches = allowedRows.filter(({ pattern }) => pattern.test(step.text)).map(({ row }) => row)
        for (const row of matches) {
          if (row.scope === 'root') getOrCreate(rootUsage, row, () => new Set<string>()).add(moduleName)
        }
        const location = `${relativeDisplay(step.path, root)}:${step.line}`
        if (matches.length === 0) {
          errors.push(`${location} 找不到 DSL row：\`${step.text}\``)
        } else if (matches.length > 1) {
          errors.push(
            `${location} 匹配到 ${matches.length} 個 DSL rows：\`${step.text}\`；${formatLocations(matches, root)}`,
          )
        }
      }
    }
  }

  for (const row of rootRows) {
    const usedBy = [...(rootUsage.get(row) ?? [])]
    if (usedBy.length === 1) {
      warnings.push(
        `介面根 DSL row \`${row.phrase}\` 只被模組「${usedBy[0]}」使用` +
          `（${relativeDisplay(row.path, root)}:${row.line}）；請由 agent 判斷是否應下放`,
      )
    }
  }

  return { errors, warnings, stats }
}

const formatReport = (root: string, { errors, warnings, stats }: AuditResult): string => {
  const lines = [
    `Feature / DSL 拓樸稽核：${root}`,
    `摘要：${stats.features} 個 feature，${stats.modules} 個含 feature 模組，` +
      `${stats.rootRows} 個根 DSL rows，${stats.moduleRows} 個模組 DSL rows，${stats.steps} 個 Gherkin steps`,
  ]
  if (errors.length > 0) lines.push('', `Errors (${errors.length}):`, ...errors.map((m) => `  [ERROR] ${m}`))
  if (warnings.length > 0) lines.push('', `Warnings (${warnings.length}):`, ...warnings.map((m) => `  [WARNING] ${m}`))
  lines.push(
    '',
    errors.length > 0
      ? '結果：FAILED（error 會使稽核失敗；warning 僅供語意判斷）'
      : '結果：PASSED（warning 不影響 exit code）',
  )
  return `${lines.join('\n')}\n`
}

const SCRIPT = basename(process.argv[1] ?? 'audit_feature_dsl_topology.ts')
const USAGE = `usage: ${SCRIPT} [-h] --root <features-root>`
const HELP = `${USAGE}

稽核 features 介面根下的模組拓樸、DSL row 唯一性，以及每個 Gherkin step 的 DSL 匹配數。

options:
  -h, --help            show this help message and exit
  --root <features-root>
                        介面 features 根目錄，例如 specs/truth/features/backend
`

const usageError = (message: string): CliOutcome => {
  process.stderr.write(`${USAGE}\n${SCRIPT}: error: ${message}\n`)
  return { kind: 'exit', code: 2 }
}

const parseCli = (args: readonly string[]): CliOutcome => {
  let values
  try {
    ;({ values } = parseArgs({
      args: [...args],
      options: { root: { type: 'string' }, help: { type: 'boolean', short: 'h' } },
      strict: true,
    }))
  } catch (error) {
    return usageError(error instanceof Error ? error.message : String(error))
  }
  if (values.help === true) {
    process.stdout.write(HELP)
    return { kind: 'exit', code: 0 }
  }
  if (values.root === undefined) return usageError('the following arguments are required: --root')
  return { kind: 'run', root: values.root }
}

const expandUser = (path: string): string => {
  if (path === '~') return homedir()
  const homePrefix = IS_WINDOWS ? /^~[\\/]/u : /^~\//u
  return homePrefix.test(path) ? join(homedir(), path.slice(2)) : path
}

/** 等同 pathlib `expanduser().resolve()`：轉絕對路徑並解析 symlink；路徑不存在時保留絕對路徑。 */
const resolveRoot = (raw: string): string => {
  const absolute = resolve(expandUser(raw))
  try {
    return realpathSync.native(absolute)
  } catch {
    return absolute
  }
}

const main = (): number => {
  const cli = parseCli(process.argv.slice(2))
  if (cli.kind === 'exit') return cli.code
  const root = resolveRoot(cli.root)
  const result = audit(root)
  process.stdout.write(formatReport(root, result))
  return result.errors.length > 0 ? 1 : 0
}

process.exitCode = main()

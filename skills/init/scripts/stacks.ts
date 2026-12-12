// The stack registry is the directory tree: ../templates/stacks/<end>/<id>/ holds skeleton/ (copied to
// the stack's slot) and stack.ts (a default-exported StackDefinition). Adding a stack adds a directory;
// nothing here or in init.ts changes.

import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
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

export type StackDefinition = {
  readonly title: string
  readonly summary: string
  readonly slot: string
  // Tools beyond the ones every project needs (COMMON_TOOLS in init.ts).
  readonly tools: readonly ToolSpec[]
  // Environment for the commands init runs for this stack.
  readonly env?: Readonly<Record<string, string>>
  // Kebab-case project names this skeleton cannot take, beyond the ends' own package names.
  readonly reservedNames?: readonly string[]
  readonly test: string
  readonly install: readonly string[]
  readonly verify: readonly Check[]
  // Pieces of specs/truth/techstack.md (templates/techstack.template.md).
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

export type Stack = StackDefinition & {
  readonly end: string
  readonly id: string
  readonly skeleton: string
}

const subdirs = (dir: string): readonly string[] =>
  readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''
const isTextList = (value: unknown): boolean => Array.isArray(value) && value.every(isText)
const isCheck = (value: unknown): boolean => {
  const check = value as Partial<Check> | undefined
  const count = check?.count
  return isText(check?.run) && (count === undefined || (count.pattern instanceof RegExp && isText(count.sample)))
}

// stack.ts is only type-checked by an editor; Node strips the types, so the shape is checked here.
const problemsOf = (definition: Partial<StackDefinition> | undefined): readonly string[] => {
  const { techstack, verify, env, reservedNames } = definition ?? {}
  const fields: Record<string, boolean> = {
    title: isText(definition?.title),
    summary: isText(definition?.summary),
    slot: isText(definition?.slot),
    tools: Array.isArray(definition?.tools),
    env:
      env === undefined ||
      (env !== null && typeof env === 'object' && Object.values(env).every((v) => typeof v === 'string')),
    reservedNames: reservedNames === undefined || isTextList(reservedNames),
    test: isText(definition?.test),
    install: isTextList(definition?.install),
    verify: Array.isArray(verify) && verify.length > 0 && verify.every(isCheck),
    'techstack.bdd': isText(techstack?.bdd),
    'techstack.end': isText(techstack?.end),
    'techstack.features': isText(techstack?.features),
    'techstack.section': isText(techstack?.section),
    'techstack.data': isTextList(techstack?.data),
    'techstack.tests': isTextList(techstack?.tests),
    'techstack.toolchain': isTextList(techstack?.toolchain),
  }
  return Object.entries(fields)
    .filter(([, ok]) => !ok)
    .map(([field]) => field)
}

export const loadStacks = async (stacksDir: string): Promise<readonly Stack[]> => {
  const dirs = subdirs(stacksDir).flatMap((end) => subdirs(join(stacksDir, end)).map((id) => ({ end, id })))
  return Promise.all(
    dirs.map(async ({ end, id }) => {
      const dir = join(stacksDir, end, id)
      const file = join(dir, 'stack.ts')
      if (!existsSync(file)) throw new Error(`stacks/${end}/${id} 沒有 stack.ts`)
      const loaded = (await import(pathToFileURL(file).href)) as { default?: StackDefinition }
      const problems = problemsOf(loaded.default)
      if (problems.length > 0) {
        throw new Error(`stacks/${end}/${id}/stack.ts 的欄位缺少或寫錯：${problems.join('、')}`)
      }
      return { ...(loaded.default as StackDefinition), end, id, skeleton: join(dir, 'skeleton') }
    }),
  )
}

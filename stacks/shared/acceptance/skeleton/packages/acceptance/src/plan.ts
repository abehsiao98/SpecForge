import {
  type Binding,
  type Bindings,
  CORE_ACTION,
  CORE_CHECK,
  type CoreCheck,
  type Deed,
  type Fields,
  isFields,
  isList,
  listOf,
  type Request,
  textOf,
  type Value,
  WEB_ACTION,
  WEB_CHECK,
  type WebCheck,
} from './bindings.ts'
import type { Example, Sentence } from './features.ts'
import { momentOf } from './time.ts'

// Puts each sentence and its one binding together, with the sentence's words in the binding's {…}.

export type Skip = { readonly skip: string }
export type CoreAction = Request | { readonly together: readonly Request[] }
export type WebAction = { readonly do: readonly Deed[] }
// The first of the people when the sentence starts with nobody's name.
type Common = { readonly text: string; readonly who: string; readonly isNamed: boolean }
export type Given = Common & {
  readonly kind: 'Given'
  readonly clock?: string
  readonly empty: readonly string[]
  readonly rows: readonly (readonly [table: string, row: Fields])[]
  readonly remove: Readonly<Record<string, Fields>>
  readonly web?: Skip | WebAction
}
export type When = Common & {
  readonly kind: 'When'
  readonly changes: readonly string[]
  readonly core: Skip | CoreAction
  readonly web: Skip | WebAction
}
export type Then = Common & {
  readonly kind: 'Then'
  readonly rejected: boolean
  readonly data?: Fields
  readonly core: Skip | CoreCheck
  readonly web: Skip | WebCheck
}
export type Step = Given | When | Then
export type Scenario = {
  readonly feature: string
  readonly name: string
  readonly steps: readonly Step[]
}
export type Words = Readonly<Record<string, string | number>>

const PLACEHOLDER = /(\{[^{}]+\})/
const DAY = /^\d{4}-\d{2}-\d{2}$/
export const isSkip = (part: object): part is Skip => 'skip' in part

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const placeholdersIn = (step: string): readonly string[] =>
  step
    .split(PLACEHOLDER)
    .filter((part) => PLACEHOLDER.test(part))
    .map((part) => part.slice(1, -1))

type Matcher = {
  readonly binding: Binding
  readonly read: (text: string) => Words | undefined
}

// "{title}" stands for any text in the quotes, a bare {n} for a number or a day, {who} for one of the people
// and {state} for one of the words listed under that name.
const matcherOf = (bindings: Bindings, binding: Binding): Matcher => {
  const parts = binding.step.split(PLACEHOLDER)
  const names = placeholdersIn(binding.step)
  const isQuoted = (i: number): boolean =>
    parts[i - 1]?.endsWith('"') === true && parts[i + 1]?.startsWith('"') === true
  const isNumber = new Set<string>()
  const source = parts.map((part, i) => {
    if (!PLACEHOLDER.test(part)) return escaped(part)
    const name = part.slice(1, -1)
    if (name === 'who') return `(${bindings.people.map(escaped).join('|')})`
    const words = bindings.words[name]
    if (words !== undefined) return `(${Object.keys(words).map(escaped).join('|')})`
    if (isQuoted(i)) return '([^"]*)'
    isNumber.add(name)
    return '(\\d{4}-\\d{2}-\\d{2}|-?\\d+(?:\\.\\d+)?)'
  })
  const pattern = new RegExp(`^${source.join('')}$`, 'u')
  return {
    binding,
    read: (text) => {
      const found = pattern.exec(text)
      if (found === null) return undefined
      const pairs = names.map((name, i) => {
        const word = found[i + 1] ?? ''
        return [name, isNumber.has(name) && !DAY.test(word) ? Number(word) : word] as const
      })
      return Object.fromEntries(pairs)
    },
  }
}

// What a binding uses {name} in.
const isUsedIn = (written: string, name: string): boolean =>
  new RegExp(`\\{([^{}]*\\*)?${escaped(name)}[}:*]`, 'u').test(written)

type Each = { readonly each: Value }
const isEach = (node: unknown): node is Each =>
  isFields(node) && Object.keys(node).join() === 'each'

// All it does and checks, as text: its step is only how the sentence reads.
const partsOf = (binding: Binding): string => JSON.stringify({ ...binding, step: '' })

// A table's columns outside { each: … } mean the whole sentence once for each row.
const isPerRow = (binding: Binding, columns: readonly string[]): boolean => {
  const parts = { ...binding, step: '' }
  const written = JSON.stringify(parts, (_, node: unknown) => (isEach(node) ? null : node))
  return columns.some((name) => isUsedIn(written, name))
}

const meaningOf = (
  bindings: Bindings,
  words: Words,
  expression: string,
): string | number | boolean | null => {
  const repeated = /^(.+)\*(.+)$/.exec(expression)
  if (repeated !== null) {
    return String(meaningOf(bindings, words, repeated[1] ?? '')).repeat(
      Number(meaningOf(bindings, words, repeated[2] ?? '')),
    )
  }
  const [name = '', list] = expression.split(':')
  const word = words[name]
  if (word === undefined) throw new Error(`綁定用到句子裡沒有的 {${expression}}`)
  if (list === undefined) return word
  if (list === 'number') return Number(word)
  const meaning = bindings.words[list]?.[word]
  if (meaning === undefined) throw new Error(`words 的 ${list} 沒有「${word}」`)
  return meaning
}

type Book = Bindings & { readonly timeZone: string }

const filler = (bindings: Book, words: Words, rows: readonly Words[] = []) => {
  const filled = (node: string): string =>
    node.replace(/\{([^{}]+)\}/g, (_, expression: string) =>
      String(meaningOf(bindings, words, expression)),
    )
  // local(…) is the binding's own: in the sentence's words it is only text.
  const text = (node: string): string =>
    node
      .split(/(local\([^()]*\))/)
      .map((part) => {
        const local = /^local\((.*)\)$/.exec(part)?.[1]
        return local === undefined ? filled(part) : momentOf(filled(local), bindings.timeZone)
      })
      .join('')
  const fill = (node: Value): Value => {
    if (typeof node === 'string') {
      const whole = /^\{([^{}]+)\}$/.exec(node)
      return whole === null ? text(node) : meaningOf(bindings, words, whole[1] ?? '')
    }
    if (isFields(node)) {
      return Object.fromEntries(
        Object.entries(node).map(([key, child]) => [text(key), fill(child)]),
      )
    }
    if (!isList(node)) return node
    return node.flatMap((item): readonly Value[] =>
      isEach(item)
        ? rows.flatMap((row) => listOf(filler(bindings, { ...words, ...row }).fill(item.each)))
        : [fill(item)],
    )
  }
  return { text, fill }
}

const numbered = ({ table }: Sentence): readonly Words[] =>
  table.map((row, i) => ({ '#': i + 1, ...row }))

const rowsOf = (
  bindings: Book,
  binding: Binding,
  words: Words,
  sentence: Sentence,
  written: readonly Words[],
): Given['rows'] => {
  const { data } = binding
  if (data === undefined) return []
  const times =
    binding.times === undefined ? 1 : Number(filler(bindings, words).text(binding.times))
  const each: readonly Words[] = Array.from({ length: times }, (_, i) => ({ '#': i + 1, ...words }))
  return each.flatMap((own) =>
    Object.entries(data).flatMap(([table, row]) => {
      const filled = filler(bindings, own, written).fill(row)
      const rows = Array.isArray(filled) ? filled : [filled]
      return rows.map((one: Value) => {
        if (!isFields(one))
          throw new Error(`「${sentence.text}」的 data 要寫成 ${table}: { 欄位: 值 }`)
        return [table, one] as const
      })
    }),
  )
}

const stepOf = (
  bindings: Book,
  binding: Binding,
  words: Words,
  sentence: Sentence,
  rows: readonly Words[] = [],
): Step => {
  // With the rows it takes its values from, which the prototype need not show either.
  const cells = rows.flatMap((row) => Object.entries(row).filter(([name]) => name !== '#'))
  const said = cells.map(([, cell]) => `"${cell}"`).join('、')
  const text = cells.length === 0 ? sentence.text : `${sentence.text}（${said}）`
  const { fill } = filler(bindings, words, rows)
  const filled = (part: Binding['core'] | Binding['web']): unknown =>
    Object.fromEntries(Object.entries<Value>({ ...part }).map(([name, node]) => [name, fill(node)]))
  // Also a name the binding writes out instead of {who}.
  const named =
    words['who'] ??
    bindings.people
      .toSorted((a, b) => b.length - a.length)
      .find((person) => text.startsWith(person))
  const common = {
    text,
    who: String(named ?? bindings.people[0]),
    isNamed: named !== undefined,
  }
  const refuse = (keys: readonly (keyof Binding)[]): void => {
    const extra = keys.filter((key) => binding[key] !== undefined)
    if (extra.length > 0)
      throw new Error(`「${text}」是 ${sentence.kind}，不能寫 ${extra.join('、')}`)
  }
  const ends = { core: binding.core, web: binding.web }
  const missing = Object.entries(ends)
    .filter(([, part]) => part === undefined)
    .map(([end]) => end)
  if (sentence.kind !== 'Given' && missing.length > 0) {
    throw new Error(`「${text}」沒有寫 ${missing.join('、')} 怎麼做；不用的寫 skip 和原因`)
  }
  if (sentence.kind === 'Given') {
    refuse(['rejected', 'changes', 'core'])
    return {
      ...common,
      kind: 'Given',
      empty: binding.empty ?? [],
      rows: rowsOf(bindings, binding, words, sentence, rows),
      remove: Object.fromEntries(
        Object.entries(binding.delete ?? {}).map(([table, row]) => [
          table,
          Object.fromEntries(Object.entries(row).map(([k, v]) => [k, fill(v)])),
        ]),
      ),
      ...(binding.clock === undefined ? {} : { clock: textOf(fill(binding.clock)) }),
      ...(ends.web === undefined ? {} : { web: WEB_ACTION.parse(filled(ends.web)) }),
    }
  }
  if (sentence.kind === 'When') {
    refuse(['clock', 'empty', 'data', 'times', 'delete', 'rejected'])
    return {
      ...common,
      kind: 'When',
      changes: (binding.changes ?? []).map((change) => textOf(fill(change))),
      core: CORE_ACTION.parse(filled(ends.core)),
      web: WEB_ACTION.parse(filled(ends.web)),
    }
  }
  refuse(['clock', 'empty', 'times', 'delete', 'changes'])
  const data = binding.data === undefined ? undefined : fill(binding.data)
  if (data !== undefined && !isFields(data)) throw new Error(`「${text}」的 data 寫法不對`)
  return {
    ...common,
    kind: 'Then',
    rejected: binding.rejected === true,
    ...(data === undefined ? {} : { data }),
    core: CORE_CHECK.parse(filled(ends.core)),
    web: WEB_CHECK.parse(filled(ends.web)),
  }
}

// A Given puts data in and never writes core; a When or a Then always does. So one sentence may be both.
const isFor = ({ core }: Binding, { kind }: Sentence): boolean =>
  (core === undefined) === (kind === 'Given')

const stepsOf = (
  bindings: Book,
  binding: Binding,
  words: Words,
  sentence: Sentence,
): readonly Step[] => {
  if (!isPerRow(binding, sentence.columns))
    return [stepOf(bindings, binding, words, sentence, numbered(sentence))]
  // Emptied once, before the first row goes in.
  return numbered(sentence).map((row, i) =>
    stepOf(
      bindings,
      i === 0 || binding.empty === undefined ? binding : { ...binding, empty: [] },
      { ...words, ...row },
      sentence,
      [row],
    ),
  )
}

// What is written under a sentence and nobody does or checks.
const unreadIn = (binding: Binding, sentence: Sentence): readonly string[] => {
  const written = partsOf(binding)
  const idle = sentence.columns.filter((name) => !isUsedIn(written, name))
  return [
    ...(idle.length === 0
      ? []
      : [`「${binding.step}」的表格欄 ${idle.join('、')} 沒有用到，做的或檢查的少了它`]),
    ...(isPerRow(binding, sentence.columns) && written.includes('{"each":')
      ? [
          `「${binding.step}」的表格欄有的在 each 裡、有的在外面：要就全部寫在 each 裡，不然都不要寫 each`,
        ]
      : []),
    ...(sentence.columns.length > 0 && sentence.table.length === 0
      ? [`「${sentence.text}」的表格只有標題，沒有資料`]
      : []),
  ]
}

export type Plan = { readonly scenarios: readonly Scenario[]; readonly problems: readonly string[] }

export const planOf = (
  bindings: Bindings,
  examples: readonly Example[],
  timeZone: string,
): Plan => {
  const book = { ...bindings, timeZone }
  const matchers = bindings.steps.map((binding) => matcherOf(bindings, binding))
  const used = new Set<Matcher>()
  const problems = new Set<string>()
  const scenarios = examples.map((example): Scenario => {
    const steps = example.sentences.flatMap((sentence): readonly Step[] => {
      if (sentence.hasDocString)
        problems.add(`「${sentence.text}」下面的多行文字沒有人讀，改成表格或寫進句子`)
      const fitting = matchers.flatMap((matcher) => {
        const words = matcher.read(sentence.text)
        return words === undefined ? [] : [{ matcher, words }]
      })
      const own = fitting.filter(({ matcher }) => isFor(matcher.binding, sentence))
      const hits = own.length > 0 ? own : fitting
      for (const { matcher } of hits) used.add(matcher)
      const [hit] = hits
      if (hit === undefined || hits.length > 1) {
        const found = hits.map(({ matcher }) => matcher.binding.step).join('、')
        problems.add(
          hit === undefined
            ? `沒有綁定：${sentence.text}`
            : `對到 ${hits.length} 條綁定（${found}）：${sentence.text}`,
        )
        return []
      }
      for (const problem of unreadIn(hit.matcher.binding, sentence)) problems.add(problem)
      try {
        return stepsOf(book, hit.matcher.binding, hit.words, sentence)
      } catch (error) {
        problems.add(
          error instanceof Error
            ? `「${hit.matcher.binding.step}」：${error.message}`
            : String(error),
        )
        return []
      }
    })
    return { feature: example.feature, name: example.name, steps }
  })
  for (const { binding } of matchers) {
    // A word of the sentence that nothing uses is a word nobody does or checks.
    const { step, ...rest } = binding
    const parts = JSON.stringify(rest)
    const idle = placeholdersIn(step).filter((name) => name !== 'who' && !isUsedIn(parts, name))
    if (idle.length > 0)
      problems.add(
        `「${step}」的 ${idle.map((name) => `{${name}}`).join('、')} 沒有用到，做的或檢查的少了它`,
      )
  }
  for (const matcher of matchers) {
    if (!used.has(matcher)) problems.add(`沒有任何一句用到，刪掉：${matcher.binding.step}`)
  }
  return { scenarios, problems: [...problems] }
}

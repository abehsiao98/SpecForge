import type { Deed, Fields, Request } from './bindings.ts'
import { checksOf, type End } from './expected.ts'
import { type CoreAction, isSkip, type Scenario, type Step, type Then } from './plan.ts'
import { camel, changeOf, type Reference, referenceOf } from './reference.ts'
import type { Contract, Operation, Prototype, Tables } from './sources.ts'

// What needs no server to see: a binding that names something the contract, the data model or the
// prototype does not have, a Then that checks nothing, an operation no example uses.

type Sources = {
  readonly contract: Contract
  readonly tables: Tables
  readonly prototype: Prototype | undefined
  readonly actions: ReadonlySet<string>
}

const requestsOf = (action: CoreAction): readonly Request[] =>
  'together' in action ? action.together : [action]

const isRequest = (part: object): part is Request => 'call' in part

const unknown = (names: Fields | undefined, known: readonly string[]): readonly string[] =>
  Object.keys(names ?? {}).filter((name) => !known.includes(name))

const stringsIn = (node: unknown): readonly string[] => {
  if (typeof node === 'string') return [node]
  return typeof node === 'object' && node !== null ? Object.values(node).flatMap(stringsIn) : []
}

export const problemsIn = (
  scenarios: readonly Scenario[],
  sources: Sources,
  ends: readonly End[],
): readonly string[] => {
  const { contract, tables, prototype, actions } = sources
  const called = new Set<string>()

  const columnProblems = (table: string, columns: readonly string[]): readonly string[] => {
    const known = tables.get(table)
    if (known === undefined) return [`資料模型沒有資料表 ${table}`]
    return columns.filter((c) => !known.has(c)).map((c) => `資料模型的 ${table} 沒有欄位 ${c}`)
  }
  // The value filled in would be of the other field of that name.
  const unclearProblems = (table: string, row: Fields): readonly string[] =>
    [...(tables.get(table) ?? [])]
      .filter((column) => contract.unclear.has(camel(column)) && row[column] === undefined)
      .map(
        (column) => `契約有好幾種不同的 ${camel(column)}，${table} 的 ${column} 要寫明是哪一個值`,
      )
  const referenceProblems = ({ table, where, column }: Reference): readonly string[] => [
    ...columnProblems(table, [
      ...where.map(([name]) => name),
      ...(column === undefined ? [] : [column]),
    ]),
    ...valueProblems(where.map(([, value]) => value)),
  ]
  // Only text that starts as a table of the data model is a reference: a title may read like one.
  const valueProblems = (node: unknown): readonly string[] =>
    stringsIn(node).flatMap((text) => {
      const reference = referenceOf(text)
      if (reference === undefined || !tables.has(reference.table)) return []
      return reference.column === undefined
        ? [`「${text}」少了欄位，寫成 表[欄=值].欄`]
        : referenceProblems(reference)
    })

  const requestProblems = (request: Request): readonly string[] => {
    const operation = contract.operations.get(request.call)
    if (operation === undefined) return [`契約沒有操作 ${request.call}`]
    called.add(request.call)
    const wrong = [
      ...unknown(request.path, operation.pathNames),
      ...operation.pathNames
        .filter((name) => request.path?.[name] === undefined)
        .map((name) => `${name}（沒有寫）`),
      ...unknown(request.query, operation.queryNames),
      ...unknown(request.body, operation.bodyFields),
    ]
    return [
      ...wrong.map((name) => `契約的 ${request.call} 沒有參數或欄位 ${name}`),
      ...valueProblems([request.path, request.query, request.body]),
    ]
  }

  const dataProblems = (step: Then): readonly string[] =>
    Object.entries(step.data ?? {}).flatMap(([key, want]) => {
      const reference = referenceOf(key)
      if (want === 'none')
        return reference === undefined ? columnProblems(key, []) : referenceProblems(reference)
      if (
        reference === undefined ||
        reference.column !== undefined ||
        typeof want !== 'object' ||
        want === null
      ) {
        return [`data 的「${key}」寫成 表[欄=值]: { 欄: 值 }，或 表[欄=值]: none、表: none`]
      }
      return [
        ...referenceProblems(reference),
        ...valueProblems(want),
        ...columnProblems(reference.table, Object.keys(want)),
      ]
    })

  const answerProblems = (step: Then, operation: Operation | undefined): readonly string[] => {
    if (isSkip(step.core)) return []
    if (operation === undefined) return ['前面沒有呼叫 API，沒有回應可以檢查']
    const { response, row, noRow, list } = step.core
    return [
      ...valueProblems([response, row, noRow, list]),
      ...unknown(response, operation.answerFields).map(
        (name) => `${operation.id} 的回應沒有欄位 ${name}`,
      ),
      ...[
        ...unknown(row, operation.rowFields),
        ...unknown(noRow, operation.rowFields),
        ...unknown(list, operation.rowFields),
      ].map((name) => `${operation.id} 的列表沒有欄位 ${name}`),
    ]
  }

  // The part of a name that is not from the sentence is the prototype's own.
  const shownProblems = (name: string, text: string): readonly string[] => {
    if (prototype === undefined || name === '') return []
    const words = [...text.matchAll(/"([^"]+)"|(\d[\d-]*)/g)].map(
      ([, quoted, number]) => quoted ?? number ?? '',
    )
    const own = [...words, text]
      .filter((word) => word !== '')
      .toSorted((a, b) => b.length - a.length)
      .reduce((rest, word) => rest.replaceAll(word, '\n'), name)
      .split('\n')
      .map((part) => part.trim())
      .filter((part) => /\p{L}/u.test(part))
    return own
      .filter((part) => !prototype.text.includes(part))
      .map((part) => `雛形上沒有「${part}」`)
  }
  const deedProblems = (deed: Deed, text: string): readonly string[] => [
    ...Object.keys(deed.fill ?? {}).flatMap((label) => shownProblems(label, text)),
    ...shownProblems(deed.click ?? '', text),
    ...(deed.use === undefined || actions.has(deed.use)
      ? []
      : [`packages/acceptance/actions.ts 沒有動作 ${deed.use}`]),
  ]
  const webProblems = (step: Step): readonly string[] => {
    const { web, text } = step
    if (web === undefined || isSkip(web)) return []
    const deeds = (web.do ?? []).flatMap((deed) => deedProblems(deed, text))
    if (step.kind !== 'Then' || isSkip(step.web)) return deeds
    const { see, notSee, alert, enabled, disabled, value, list } = step.web
    const lists = Array.isArray(list) ? [] : Object.keys(list ?? {})
    const names = [see, notSee, alert, enabled, disabled, ...Object.keys(value ?? {}), ...lists]
    return [
      ...deeds,
      ...valueProblems([see, notSee, value, list]),
      ...names.flatMap((name) => shownProblems(name ?? '', text)),
    ]
  }

  const stepProblems = (step: Step, before: Operation | undefined): readonly string[] => {
    const requests = step.kind !== 'When' || isSkip(step.core) ? [] : requestsOf(step.core)
    const own = [...requests.flatMap(requestProblems), ...webProblems(step)]
    if (step.kind === 'Given') {
      return [
        ...own,
        ...step.empty.flatMap((table) => columnProblems(table, [])),
        ...step.rows.flatMap(([table, row]) => [
          ...columnProblems(table, Object.keys(row)),
          ...valueProblems(row),
          ...unclearProblems(table, row),
        ]),
        ...Object.entries(step.remove).flatMap(([table, row]) =>
          columnProblems(table, Object.keys(row)),
        ),
      ]
    }
    if (step.kind === 'When') {
      return [
        ...own,
        ...step.changes
          .map(changeOf)
          .flatMap((change) =>
            change.kind === 'add'
              ? columnProblems(change.table, [])
              : referenceProblems(change.row),
          ),
      ]
    }
    const asked = !isSkip(step.core) && isRequest(step.core) ? step.core : undefined
    const nothing = ends.filter(
      (end) =>
        !isSkip(step[end]) && checksOf(step, end).length === (step.data === undefined ? 0 : 1),
    )
    return [
      ...own,
      ...nothing.map((end) => `${end} 沒有寫檢查什麼；不用驗的寫 skip 和原因`),
      ...(asked === undefined ? [] : requestProblems(asked)),
      ...dataProblems(step),
      ...answerProblems(step, asked === undefined ? before : contract.operations.get(asked.call)),
    ]
  }

  // An end runs an example only when it does every When of it.
  const unseenProblems = ({ steps }: Scenario): readonly string[] => {
    const running = ends.filter(
      (end) => !steps.some((step) => step.kind === 'When' && isSkip(step[end])),
    )
    return steps.flatMap((step) => {
      const isSeen =
        step.kind === 'Then'
          ? running.some((end) => checksOf(step, end).length > 0)
          : step.kind === 'Given' || running.length > 0
      if (isSeen) return []
      return [
        step.kind === 'When'
          ? `「${step.text}」：沒有一端從頭做到尾，這個例子不會跑`
          : `「${step.text}」：沒有一端驗這一句`,
      ]
    })
  }
  // What may not happen has to be looked at, or the example passes either way.
  // Of the deed that is refused nothing may change, which is looked at anyway.
  const unsureProblems = ({ steps }: Scenario): readonly string[] => {
    const isRefused = steps.some((step) => step.kind === 'Then' && step.rejected)
    const last = steps.findLast((step) => step.kind === 'When')
    return steps.some((step) => step.kind === 'Then' && step.data !== undefined)
      ? []
      : steps.flatMap((step) =>
          step.kind === 'When' &&
          !(isRefused && step === last) &&
          step.changes.some((change) => changeOf(change).mayStay)
            ? [`「${step.text}」：changes 有加 ? 的，這個例子要有一句 Then 用 data 驗有沒有發生`]
            : [],
        )
  }
  // Refused for another reason than the sentence's would pass too.
  const refusalProblems = ({ steps }: Scenario): readonly string[] => {
    if (steps.some((step) => step.kind === 'When' && isSkip(step.core))) return []
    const refused = steps.find((step) => step.kind === 'Then' && step.rejected)
    if (refused === undefined) return []
    const own = steps.flatMap((step) =>
      step.kind === 'Then' && !isSkip(step.core) && step.core.call === undefined ? [step.core] : [],
    )
    const status = own.flatMap((check) => [
      ...(check.status === undefined ? [] : [check.status]),
      ...(check.statuses ?? []),
    ])
    const isTold = own.some(
      (check) => check.response?.['detail'] !== undefined || check.noDetail !== undefined,
    )
    const lacking = [
      ...(status.length === 0 ? ['status'] : []),
      ...(status.includes(400) && own.every((check) => check.field === undefined)
        ? ['field（是哪一個欄位的錯）']
        : []),
      ...(status.some((one) => one > 400) && !isTold
        ? ['response: { detail: 提示的原文 }，沒有原文的寫 noDetail: 原因']
        : []),
    ]
    return lacking.map((one) => `「${refused.text}」：說會被拒絕的，core 要寫 ${one}`)
  }
  // Whose screen a Then reads: a person's own, or the last one looked at when it names nobody.
  const screenProblems = ({ steps }: Scenario): readonly string[] => {
    if (steps.some((step) => step.kind === 'When' && isSkip(step.web))) return []
    const open = new Set<string>()
    return steps.flatMap((step) => {
      if (step.web === undefined || isSkip(step.web)) return []
      const isLost =
        step.kind === 'Then' &&
        !(step.isNamed ? open.has(step.who) : open.size > 0) &&
        step.web.do?.[0]?.open === undefined
      if (step.kind !== 'Then' || step.isNamed || open.size === 0) open.add(step.who)
      return isLost
        ? [
            `「${step.text}」：${step.isNamed ? step.who : ''}還沒有畫面，web 要先寫 do: [{ open: 網址 }]`,
          ]
        : []
    })
  }

  const found = scenarios.flatMap((scenario) => {
    let last: Operation | undefined
    const own = scenario.steps.flatMap((step) => {
      if (step.kind === 'When' && !isSkip(step.core)) {
        const [first] = requestsOf(step.core)
        last = contract.operations.get(first?.call ?? '')
      }
      return stepProblems(step, last).map((problem) => `「${step.text}」：${problem}`)
    })
    return [
      ...own,
      ...unseenProblems(scenario),
      ...unsureProblems(scenario),
      ...refusalProblems(scenario),
      ...screenProblems(scenario),
    ]
  })
  // The template's own health checks are specs/baseline/'s.
  const unused = [...contract.operations.values()]
    .filter(({ id, path }) => !called.has(id) && !path.startsWith('/health'))
    .map(({ id }) => id)
  return [...new Set([...found, ...unused.map((id) => `契約的 ${id} 沒有任何例子用到`)])]
}

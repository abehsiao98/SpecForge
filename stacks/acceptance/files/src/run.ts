import { fieldsOf, isFields, listOf, type Value } from './bindings.ts'
import type { Allowed, Database } from './database.ts'
import type { Driver } from './driver.ts'
import { type End, expectedChecks } from './expected.ts'
import { type Given, isSkip, type Scenario, type Then, type When } from './plan.ts'
import { ProductRed } from './red.ts'
import { changeOf } from './reference.ts'
import { momentOf } from './time.ts'

export type Kind = '產品沒做到' | '環境沒起來' | '測試漏做檢查' | '測試或綁定有錯'
export type Failure = { readonly name: string; readonly kind: Kind; readonly message: string }
export type Result = {
  readonly count: number
  readonly checks: number
  readonly skipped: readonly string[]
  readonly failures: readonly Failure[]
}
type Options = {
  readonly end: End
  readonly scenarios: readonly Scenario[]
  readonly database: Database
  readonly driver: Driver
  readonly setClock: (now: string) => Promise<void>
  readonly timeZone: string
  readonly isWhole: boolean
  // Stops at the first red.
  readonly isOneEnough?: boolean
}

class MissedCheck extends Error {}

const START = '2000-01-01T00:00:00.000Z'
const ABSENT = new Set(['notSee', 'noRow', 'noAlert'])

const wrongOf = (value: Value): Value => {
  if (typeof value === 'boolean') return !value
  if (typeof value === 'number') return value + 1
  if (value === null) return '✗'
  if (typeof value === 'string') return `${value}✗`
  if (isFields(value)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, wrongOf(v)]))
  }
  return [...listOf(value), '✗']
}

// Each with one value wrong: a check that still passes is one that does not look at it.
const wrongsOf = (name: string, wanted: Value): readonly Value[] => {
  if (name === 'data' && isFields(wanted)) {
    return Object.entries(wanted).flatMap(([key, want]): readonly Value[] => {
      const alone = (value: Value): Value => ({ [key]: value })
      return isFields(want)
        ? Object.keys(want).map((column) =>
            alone({ ...want, [column]: wrongOf(want[column] ?? null) }),
          )
        : [alone('some')]
    })
  }
  if (isFields(wanted))
    return Object.keys(wanted).map((key) => ({ ...wanted, [key]: wrongOf(wanted[key] ?? null) }))
  return [wrongOf(wanted)]
}

const kindOf = (error: unknown): Kind => {
  if (error instanceof ProductRed) return '產品沒做到'
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : ''
  return /ECONNREFUSED|ECONNRESET|fetch failed|ERR_CONNECTION|Connection terminated/.test(
    `${String(error)} ${cause}`,
  )
    ? '環境沒起來'
    : '測試或綁定有錯'
}

const isRefused = async (check: () => Promise<void>): Promise<boolean> => {
  try {
    await check()
    return false
  } catch (error) {
    if (error instanceof ProductRed) return true
    throw error
  }
}

export const runExamples = async (options: Options): Promise<Result> => {
  const { end, database, driver } = options
  let checks = 0

  const runOne = async (scenario: Scenario): Promise<void> => {
    const done = new Set<string>()
    let now = START
    const setNow = async (at: string): Promise<void> => {
      now = at
      await options.setClock(at)
    }
    const record = (i: number, name: string): void => {
      done.add(`${i}:${name}`)
      checks += 1
    }

    const check = async (
      i: number,
      step: Then,
      name: string,
      written: Value,
      at: (value: Value, isRetry: boolean) => Promise<void>,
    ): Promise<void> => {
      const wanted = database.resolve(written)
      await at(wanted, true)
      const there = ABSENT.has(name) ? await driver.present(step, name) : undefined
      const own = there === undefined ? [] : [there]
      const wrongs = ABSENT.has(name) ? own : wrongsOf(name, wanted)
      for (const wrong of wrongs) {
        if (!(await isRefused(() => at(wrong, false))))
          throw new Error(
            `「${step.text}」的 ${name} 換成錯的值 ${JSON.stringify(wrong)} 還是通過，綁定寫得太鬆`,
          )
      }
      record(i, name)
    }

    const prepareData = async (step: Given): Promise<void> => {
      if (step.clock !== undefined) {
        await setNow(momentOf(step.clock, options.timeZone))
        await driver.setNow(now)
      }
      for (const table of step.empty) await database.clear(table)
      // A row may take its value from the one before it.
      for (const [table, row] of step.rows) {
        await database.insert(table, row, now)
        await database.snapshot()
      }
      for (const [table, where] of Object.entries(step.remove)) await database.remove(table, where)
      if (end === 'web' && step.web !== undefined && !isSkip(step.web)) await driver.act(step)
    }

    const doDeed = async (i: number, step: When, rejected: boolean): Promise<void> => {
      const before = await database.snapshot()
      // Which rows it may change is settled before it runs: it may change what they are found by.
      const allowed: readonly Allowed[] = rejected
        ? []
        : step.changes.flatMap((change) => database.allow(changeOf(change), before))
      await driver.act(step)
      await driver.checkOutcome(step, rejected)
      record(i, 'outcome')
      database.checkChanges(before, await database.snapshot(), allowed)
      record(i, 'changes')
    }

    const checkThen = async (i: number, step: Then): Promise<void> => {
      const part = step[end]
      if (!isSkip(part)) {
        await driver.prepare(step)
        for (const [name, wanted] of Object.entries<Value>({ ...part })) {
          if (['call', 'path', 'query', 'noDetail', 'do', 'within'].includes(name)) continue
          await check(i, step, name, wanted, (value, isRetry) =>
            driver.check(step, name, value, isRetry),
          )
        }
      }
      if (step.data !== undefined)
        await check(i, step, 'data', step.data, (value) => database.checkData(fieldsOf(value)))
    }

    await database.empty()
    await setNow(START)
    await driver.start(scenario, now)
    // The last deed is the one a sentence says is refused; those before it set the scene.
    const lastDeed = scenario.steps.findLastIndex((step) => step.kind === 'When')
    const isRejected = scenario.steps.some((step) => step.kind === 'Then' && step.rejected)
    let hasBegun = false
    for (const [i, step] of scenario.steps.entries()) {
      if (step.kind === 'Given') await prepareData(step)
      else if (step.kind === 'When') {
        if (!hasBegun) await driver.begin(step.who)
        hasBegun = true
        await doDeed(i, step, isRejected && i === lastDeed)
      } else await checkThen(i, step)
    }
    const missing = expectedChecks(scenario, end).filter((name) => !done.has(name))
    if (missing.length > 0) {
      const named = missing.map((one) => {
        const [i = '0', name = ''] = one.split(':')
        return `「${scenario.steps[Number(i)]?.text ?? ''}」的 ${name}`
      })
      throw new MissedCheck(`少做了檢查：${named.join('、')}`)
    }
    await driver.finish(scenario)
  }

  const failures: Failure[] = []
  const skipped: string[] = []
  let count = 0
  for (const scenario of options.scenarios) {
    if (options.isOneEnough === true && failures.length > 0) break
    const reason = scenario.steps.flatMap((step) =>
      step.kind === 'When' && isSkip(step[end]) ? [step[end].skip] : [],
    )[0]
    if (reason === undefined) {
      count += 1
      try {
        await runOne(scenario)
      } catch (error) {
        const kind = error instanceof MissedCheck ? '測試漏做檢查' : kindOf(error)
        failures.push({
          name: scenario.name,
          kind,
          message: error instanceof Error ? error.message : String(error),
        })
      }
    } else skipped.push(`${scenario.name}（${reason}）`)
  }
  if (count + skipped.length === 0)
    failures.push({ name: '全部', kind: '測試或綁定有錯', message: '沒有跑到任何例子' })
  // Of the whole product, so not when one feature runs alone, and only once its examples pass.
  if (options.isWhole && failures.length === 0) {
    for (const message of await driver.extras(runOne))
      failures.push({ name: '每一端都做的檢查', kind: '產品沒做到', message })
  }
  return { count, checks, skipped, failures }
}

import { createHmac } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import {
  value as answerBody,
  type Fields,
  fieldsOf,
  isFields,
  listOf,
  type Request,
  textOf,
  type Value,
} from './bindings.ts'
import { type Database, has, isSame } from './database.ts'
import type { Driver } from './driver.ts'
import { type Asked, askedAgain, askedForEach, readInVain } from './growth.ts'
import { isSkip } from './plan.ts'
import { red } from './red.ts'
import { changeOf } from './reference.ts'
import type { Contract } from './sources.ts'
import type { Meter } from './speed.ts'

type Answer = { readonly status: number; readonly body: Readonly<Record<string, Value>> }
type Rows = readonly Fields[]

const TIMEOUT = 15_000

// The core's own development key (its settings): an API that needs a login is called as someone logged in.
const KEY = 'dev-only-jwt-key-never-in-production'
const PARTY = '{{PROJECT_NAME}}'

const encoded = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url')

export const loginToken = (): string => {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const content = `${encoded({ alg: 'HS256', typ: 'JWT' })}.${encoded({ iss: PARTY, aud: PARTY, sub: 'acceptance', exp })}`
  return `${content}.${createHmac('sha256', KEY).update(content).digest('base64url')}`
}

const rowsOf = (answer: Answer): Rows => {
  const { items } = answer.body
  if (!Array.isArray(items))
    return red(`應該回一個列表，回的是 ${answer.status} ${JSON.stringify(answer.body)}`)
  return items.filter(isFields)
}

// Enough that a growing number is not chance.
const MANY = 20
type Read = { readonly call: string; readonly url: string }

const sqlOf = ({ query }: Asked): string => query.replace(/\s+/g, ' ').slice(0, 300)
const mostRead = (asked: readonly Asked[]): string =>
  asked
    .toSorted((a, b) => b.rows - a.rows)
    .slice(0, 1)
    .map(sqlOf)
    .join('')
const totalOf = ({ body }: Answer): number => Number(body['total'] ?? 0)

export const openApi = (
  base: string,
  contract: Contract,
  database: Database,
  meter: Meter,
): Driver => {
  // The reads this example made, to make again with more data.
  const reads = new Map<string, Read>()
  // Tables it could not get more data into, or only data the core does not read.
  const uncompared = new Set<string>()
  // What the last deed was answered, and what the Then being checked reads: that, unless it asks itself.
  let answers: readonly Answer[] = []
  let read: readonly Answer[] = []

  const send = async (request: Request): Promise<Answer> => {
    const operation = contract.operations.get(request.call)
    if (operation === undefined) throw new Error(`契約沒有操作 ${request.call}`)
    const resolved = (part: Fields | undefined): Fields => {
      const found = database.resolve(part ?? {})
      return isFields(found) ? found : {}
    }
    const names = resolved(request.path)
    const path = operation.path.replace(/\{(\w+)\}/g, (_, name: string) =>
      encodeURIComponent(textOf(names[name] ?? null)),
    )
    const query = new URLSearchParams(
      Object.entries(resolved(request.query)).flatMap(([name, value]) =>
        (Array.isArray(value) ? value : [value])
          .filter((one) => one !== null)
          .map((one) => [name, String(one)]),
      ),
    )
    const url = `${path}?${query.toString()}`
    const response = await fetch(`${base}${url}`, {
      method: operation.method,
      signal: AbortSignal.timeout(TIMEOUT),
      headers: {
        ...(operation.isPublic ? {} : { authorization: `Bearer ${loginToken()}` }),
        ...(request.body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(request.body === undefined ? {} : { body: JSON.stringify(resolved(request.body)) }),
    })
    const text = await response.text()
    if (!operation.statuses.includes(response.status)) {
      red(`${request.call} 回 ${response.status}，契約沒有寫這個狀態碼：${text.slice(0, 300)}`)
    }
    if (operation.method === 'GET' && response.ok) reads.set(url, { call: request.call, url })
    const body = answerBody.parse(text === '' ? {} : JSON.parse(text))
    return { status: response.status, body: isFields(body) ? body : { items: body } }
  }

  const sendOnce = async (request: Request): Promise<Answer> => {
    const { result, asked } = await meter.measure(() => send(request))
    const again = askedForEach(request.body, asked)
    if (again !== undefined)
      red(`${request.call} 一次就把同一句查了 ${again.calls} 次，改成一次查完：${sqlOf(again)}`)
    return result
  }

  type Asking = { readonly read: Read; readonly answer: Answer; readonly asked: readonly Asked[] }
  const readAgain = async (one: Read): Promise<Asking> => {
    const { result: answer, asked } = await meter.measure(async (): Promise<Answer> => {
      const { isPublic } = contract.operations.get(one.call) ?? { isPublic: false }
      const response = await fetch(`${base}${one.url}`, {
        signal: AbortSignal.timeout(TIMEOUT),
        headers: isPublic ? {} : { authorization: `Bearer ${loginToken()}` },
      })
      const body = answerBody.parse(await response.json())
      return { status: response.status, body: isFields(body) ? body : {} }
    })
    return { read: one, answer, asked }
  }
  const readAll = async (all: readonly Read[]): Promise<readonly Asking[]> => {
    const found: Asking[] = []
    for (const one of all) found.push(await readAgain(one))
    return found
  }
  // A list that answers all it has, whatever page is asked for, grows without an end. Asked once its
  // tables hold many rows.
  const checkPaging = async (pages: readonly Read[]): Promise<void> => {
    for (const { call, url } of pages) {
      const pageOf = async (limit: number, offset: number): Promise<Rows> => {
        const page = new URL(url, base)
        page.searchParams.set('limit', String(limit))
        page.searchParams.set('offset', String(offset))
        const { answer } = await readAgain({ call, url: `${page.pathname}${page.search}` })
        if (answer.status !== 200)
          red(`${call}：limit=${limit}、offset=${offset} 回 ${answer.status}，應該是 200`)
        return rowsOf(answer)
      }
      const first = await pageOf(1, 0)
      if (first.length > 1) red(`${call}：limit=1 卻回了 ${first.length} 筆`)
      const three = await pageOf(3, 0)
      // Not offset=1 of one row: an offset read as the page's number gives the same.
      if (three.length > 1 && !isDeepStrictEqual(await pageOf(2, 1), three.slice(1)))
        red(`${call}：offset=1 拿到的不是從第 2 筆開始`)
    }
  }

  // The same read with more of each table in turn. Done right it asks the same questions as before, and
  // for a page of one row reads no more rows however many there are.
  const checkGrowth = async (): Promise<void> => {
    const pages = [...reads.values()].flatMap(({ call, url }): readonly Read[] => {
      if (contract.operations.get(call)?.queryNames.includes('limit') !== true) return []
      const one = new URL(url, base)
      one.searchParams.set('limit', '1')
      return [{ call, url: `${one.pathname}${one.search}` }]
    })
    const all = [...reads.values(), ...pages]
    if (all.length === 0) return
    let before = await readAll(all)
    const queries = before.flatMap((one) => one.asked.map(({ query }) => query)).join('\n')
    for (const table of database.tables.filter((name) =>
      new RegExp(`\\b${name}\\b`).test(queries),
    )) {
      const isMore = await database.multiply(table, MANY)
      const after = await readAll(all)
      if (!isMore || after.some(({ answer }, i) => answer.status !== before[i]?.answer.status))
        uncompared.add(table)
      for (const [i, now] of after.entries()) {
        const old = before[i]
        if (old?.answer.status !== 200 || now.answer.status !== 200) continue
        const again = askedAgain(old.asked, now.asked)
        if (again !== undefined)
          red(
            `${now.read.call}：${table} 變多，同一句就查了 ${again.calls} 次，改成一次查完：${sqlOf(again)}`,
          )
        const isPage = i >= reads.size && totalOf(now.answer) >= totalOf(old.answer) + MANY
        const vain = readInVain(
          { body: old.answer.body, asked: old.asked },
          { body: now.answer.body, asked: now.asked },
        )
        if (isPage && vain >= MANY)
          red(
            `${now.read.call}：只要 1 筆，${table} 變多，卻多讀回 ${vain} 筆，篩選和分頁要在資料庫做：${mostRead(now.asked)}`,
          )
      }
      before = after
    }
    await checkPaging(pages)
  }

  const only = (): Answer => read[0] ?? red('還沒有呼叫 API，沒有回應可以檢查')

  return {
    start: () => {
      answers = []
      reads.clear()
      return Promise.resolve()
    },
    setNow: () => Promise.resolve(),
    begin: () => Promise.resolve(),
    act: async (step) => {
      if (step.kind === 'Given' || isSkip(step.core)) return
      if (!('together' in step.core)) {
        answers = [await sendOnce(step.core)]
        return
      }
      const got: Answer[] = []
      const changes = step.changes.map(changeOf)
      const tables = [
        ...new Set(
          changes.map((change) => (change.kind === 'add' ? change.table : change.row.table)),
        ),
      ]
      await database.together(
        tables,
        step.core.together.map((request) => async () => {
          got.push(await send(request))
        }),
      )
      answers = got
    },
    checkOutcome: (step, rejected) => {
      if (isSkip(step.core)) return Promise.resolve()
      const refused = answers.filter((answer) => answer.status >= 400)
      const shown = answers
        .map((answer) => `${answer.status} ${JSON.stringify(answer.body)}`)
        .join('、')
      if (rejected && refused.length === 0) red(`應該被拒絕，回的是 ${shown}`)
      // Of several at once some may be refused: which ones, the example says (statuses).
      if (!rejected && refused.length === answers.length) red(`應該成功，回的是 ${shown}`)
      return Promise.resolve()
    },
    prepare: async (step) => {
      read = answers
      if (isSkip(step.core) || step.core.call === undefined) return
      const { call, path, query } = step.core
      const answer = await send({
        call,
        ...(path === undefined ? {} : { path }),
        ...(query === undefined ? {} : { query }),
      })
      if (answer.status >= 400 && step.core.status === undefined) red(`${call} 回 ${answer.status}`)
      read = [answer]
    },
    check: (_, name, wanted) => {
      const { status, body } = only()
      const checks: Readonly<Record<string, () => boolean>> = {
        status: () => status === wanted,
        statuses: () =>
          isDeepStrictEqual(
            read.map((answer) => answer.status).toSorted((a, b) => a - b),
            listOf(wanted)
              .map(Number)
              .toSorted((a, b) => a - b),
          ),
        field: () => {
          const errors = body['errors']
          if (!isFields(errors)) return false
          if (!isFields(wanted)) return Object.hasOwn(errors, textOf(wanted))
          return Object.entries(wanted).every(([field, told]) =>
            listOf(errors[field] ?? []).includes(told),
          )
        },
        response: () => has(body, fieldsOf(wanted)),
        row: () => rowsOf(only()).some((row) => has(row, fieldsOf(wanted))),
        noRow: () => !rowsOf(only()).some((row) => has(row, fieldsOf(wanted))),
        list: () =>
          Object.entries(fieldsOf(wanted)).every(([field, values]) =>
            isSame(
              rowsOf(only()).map((row) => row[field] ?? null),
              values,
            ),
          ),
      }
      const right = checks[name]
      if (right === undefined) throw new Error(`不認得的檢查 ${name}`)
      if (!right())
        red(
          `${name} 應該是 ${JSON.stringify(wanted)}，實際是 ${status} ${JSON.stringify(body).slice(0, 500)}`,
        )
      return Promise.resolve()
    },
    present: (step, name) => {
      if (name !== 'noRow' || isSkip(step.core)) return Promise.resolve(undefined)
      const [row] = rowsOf(only())
      const fields = Object.keys(step.core.noRow ?? {})
      return Promise.resolve(
        row === undefined
          ? undefined
          : Object.fromEntries(fields.map((field) => [field, row[field] ?? null])),
      )
    },
    finish: checkGrowth,
    extras: async () =>
      (await meter.unindexed()).map((one) => `${one} 沒有索引，在 DBML 和資料表加上`),
    notes: () =>
      [...uncompared].map(
        (table) =>
          `沒比到 ${table} 變多時查幾次資料庫：它的限制讓測試加不了資料，自己看有沒有在迴圈裡查`,
      ),
    close: () => meter.close(),
  }
}

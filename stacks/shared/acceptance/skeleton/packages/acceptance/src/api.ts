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
import { type Database, has } from './database.ts'
import type { Driver } from './driver.ts'
import { isSkip } from './plan.ts'
import { red } from './red.ts'
import { changeOf } from './reference.ts'
import type { Contract } from './sources.ts'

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

export const openApi = (base: string, contract: Contract, database: Database): Driver => {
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
    const response = await fetch(`${base}${path}?${query.toString()}`, {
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
    const body = answerBody.parse(text === '' ? {} : JSON.parse(text))
    return { status: response.status, body: isFields(body) ? body : { items: body } }
  }

  const only = (): Answer => read[0] ?? red('還沒有呼叫 API，沒有回應可以檢查')

  return {
    start: () => {
      answers = []
      return Promise.resolve()
    },
    setNow: () => Promise.resolve(),
    begin: () => Promise.resolve(),
    act: async (step) => {
      if (step.core === undefined || isSkip(step.core)) return
      if (!('together' in step.core)) {
        answers = [await send(step.core)]
        return
      }
      const got: Answer[] = []
      const changes = step.kind === 'When' ? step.changes.map(changeOf) : []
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
            isDeepStrictEqual(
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
    finish: () => Promise.resolve(),
    extras: () => Promise.resolve([]),
    close: () => Promise.resolve(),
  }
}

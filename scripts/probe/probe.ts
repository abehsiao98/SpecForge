// real-run's fixed probe: a contract that keeps the conventions, what each core
// must refuse and accept, and what it must answer. The contract and the cases are written once, here.
// Each core's stack module holds only the table and endpoints that serve them, written as
// /build-product writes a feature (stacks/core/<id>/probe/, laid out as the stack's slot); no
// product project gets them.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'

const CONTRACTS = 'specs/truth/contracts'
// Split as design-api splits a contract: the root file's paths and schemas are $refs to the group's
// operations and its schemas.
const GROUP = 'groups/probe.yaml'
const SCHEMAS = 'components/schemas/probe.yaml'
const PATHS: Readonly<Record<string, string>> = { '/probe-items': 'listProbeItems', '/probe-items/{id}': 'getProbeItem', '/probe-items/total': 'totalProbeItems' }

// The project's root contract with the probe's paths and schemas in front of its own.
export const withProbe = (openapi: string, schemas: string): string => {
  if (!/^paths:\r?\n/m.test(openapi) || !/^ {2}schemas:\r?\n/m.test(openapi)) {
    throw new Error(`${CONTRACTS}/openapi.yaml has no "paths:" or "  schemas:" line to put the probe under`)
  }
  const paths = Object.entries(PATHS)
    .map(([path, key]) => `  ${path}:\n    $ref: ./${GROUP}#/${key}\n`)
    .join('')
  const refs = [...schemas.matchAll(/^(\w+):\r?$/gm)].map(([, name]) => `    ${name}:\n      $ref: ./${SCHEMAS}#/${name}\n`).join('')
  return openapi.replace(/^paths:\r?\n/m, (line) => `${line}${paths}`).replace(/^ {2}schemas:\r?\n/m, (line) => `${line}${refs}`)
}

const write = (path: string, text: string): void => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}

// Adds the probe to a project new-project made: the contract's parts, and the core's files (filled
// in as new-project fills a stack's files) under its slot.
export const addProbe = (dir: string, files: readonly (readonly [path: string, text: string])[]): void => {
  const schemas = readFileSync(join(import.meta.dirname, SCHEMAS), 'utf8')
  write(join(dir, CONTRACTS, GROUP), readFileSync(join(import.meta.dirname, GROUP), 'utf8'))
  write(join(dir, CONTRACTS, SCHEMAS), schemas)
  const root = join(dir, CONTRACTS, 'openapi.yaml')
  writeFileSync(root, withProbe(readFileSync(root, 'utf8'), schemas))
  for (const [path, text] of files) write(join(dir, path), text)
}

export type Answer = { readonly status: number; readonly body: unknown }
type Fields = Readonly<Record<string, unknown>>

const ITEMS = '/probe-items'
const UNKNOWN_ID = '0190c9b0-8d41-7f4e-9a52-3c1d2e4f5a6b'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const UTC_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,7})?Z$/
const ITEM_FIELDS = ['id', 'name', 'note', 'status', 'quantity', 'points', 'ratio', 'dueDate', 'remindAt', 'nextStatus', 'details', 'lines', 'reminder', 'lineNames', 'version', 'createdAt', 'updatedAt']
const NULLABLE = ['remindAt', 'nextStatus', 'reminder']
const OPTIONAL = ['note', 'details']
const TIMES = ['remindAt', 'createdAt', 'updatedAt']

const VALID = {
  name: 'Probe item',
  note: 'First line\nsecond line',
  status: 'active',
  quantity: 3,
  points: 9007199254740991,
  ratio: 12.5,
  dueDate: '2026-03-01',
  remindAt: '2026-03-01T09:30:00Z',
  nextStatus: 'archived',
  lines: [{ name: 'First line' }],
} as const

const OWNER = '0190c9b0-8d41-7f4e-9a52-3c1d2e4f5a6c'
// Every other way to write a field that the contract's lint lets through (ProbeDetails).
const DETAILS = {
  isUrgent: true,
  seenAt: '2026-03-01T09:30:00Z',
  size: 'small',
  kind: null,
  weight: 0.5,
  place: { name: 'Taipei', status: 'open' },
  statuses: ['archived', 'active'],
  ownerIds: [OWNER],
  days: ['2026-03-01'],
  times: ['2026-03-01T09:30:00Z'],
  secret: ' kept as it is ',
} as const

const without = (fields: Fields, key: string): Fields => Object.fromEntries(Object.entries(fields).filter(([k]) => k !== key))

// Each differs from VALID in one field, which the 400's errors must name as the contract spells it, with
// the contract's own message (x-messages) where it has one for that limit, or the template's.
const BAD_BODIES: readonly (readonly [name: string, body: Fields, field: string, told?: string])[] = [
  ['超長的單行文字', { ...VALID, name: 'x'.repeat(256) }, 'name', '名稱最多 255 字'],
  ['表情符號超長的單行文字', { ...VALID, name: '😀'.repeat(256) }, 'name', '名稱最多 255 字'],
  ['空字串', { ...VALID, name: '' }, 'name', '請輸入名稱'],
  ['只有空白的單行文字', { ...VALID, name: ' \t\u3000' }, 'name', '請輸入名稱'],
  ['換行的單行文字', { ...VALID, name: 'Probe\nitem' }, 'name', '格式或值不符合規定。'],
  ['超長的多行文字', { ...VALID, note: 'x'.repeat(2001) }, 'note', '最多 2000 個字。'],
  ['缺必填欄位', without(VALID, 'name'), 'name', '請輸入名稱'],
  ['送 null 的選填欄位', { ...VALID, note: null }, 'note', '格式或值不符合規定。'],
  ['契約沒有的欄位', { ...VALID, nmae: 'Probe item' }, 'nmae', '沒有這個欄位。'],
  ['陣列裡物件的契約沒有的欄位', { ...VALID, lines: [{ name: 'Line', note: 'x' }] }, 'lines[0].note', '沒有這個欄位。'],
  ['帶 NUL 的文字', { ...VALID, note: 'a\0b' }, 'note', '文字裡有不能存的字元。'],
  ['只有半個表情符號的文字', { ...VALID, note: '\ud83d' }, 'note', '文字裡有不能存的字元。'],
  ['超出範圍的整數', { ...VALID, quantity: 1001 }, 'quantity', '數量最多 1000'],
  ['超出 int32 的整數', { ...VALID, quantity: 2147483648 }, 'quantity', '數量最多 1000'],
  ['比下限小的整數，只寫了型別的提示', { ...VALID, quantity: -1 }, 'quantity', '不能小於 0。'],
  ['超過 2^53 的整數', { ...VALID, quantity: 9007199254740992 }, 'quantity', '數量最多 1000'],
  ['大到存不下的負數', { ...VALID, quantity: -1e30 }, 'quantity', '不能小於 0。'],
  ['不是整數的整數', { ...VALID, quantity: 1.5 }, 'quantity', '數量要是整數'],
  ['寫成文字的整數', { ...VALID, quantity: '3' }, 'quantity', '數量要是整數'],
  ['超過 2^53−1 的 int64', { ...VALID, points: 9007199254740992 }, 'points'],
  ['超出範圍的小數', { ...VALID, ratio: 100.5 }, 'ratio', '不能大於 100。'],
  ['沒列出的列舉值', { ...VALID, status: 'paused' }, 'status', '格式或值不符合規定。'],
  ['大小寫不同的列舉值', { ...VALID, status: 'Active' }, 'status'],
  ['數字的列舉值', { ...VALID, status: 0 }, 'status'],
  ['可空的列舉沒列出的值', { ...VALID, nextStatus: 'paused' }, 'nextStatus'],
  ['不存在的日期', { ...VALID, dueDate: '2026-02-30' }, 'dueDate', '沒有這一天'],
  ['0000 年的日期', { ...VALID, dueDate: '0000-01-01' }, 'dueDate', '沒有這一天'],
  ['沒有秒的時間', { ...VALID, remindAt: '2026-03-01T09:30Z' }, 'remindAt'],
  ['太細的時間', { ...VALID, remindAt: '2026-03-01T09:30:00.12345678Z' }, 'remindAt'],
  ['24 點的時間', { ...VALID, remindAt: '2026-03-01T24:00:00Z' }, 'remindAt'],
  ['小數點後面沒有數字的時間', { ...VALID, remindAt: '2026-03-01T09:30:00.Z' }, 'remindAt'],
  ['0099 年的時間', { ...VALID, remindAt: '0099-12-31T23:59:59Z' }, 'remindAt'],
  ['比下限小一點點的小數', { ...VALID, ratio: -2.5e-42 }, 'ratio', '不能小於 0。'],
  ['小到幾乎是 0 的小數當整數', { ...VALID, quantity: 2.5e-42 }, 'quantity', '數量要是整數'],
  ['大到放不進任何整數的整數', { ...VALID, quantity: 1e20 }, 'quantity', '數量最多 1000'],
  ['名稱是 constructor 的欄位', { ...VALID, constructor: 1 }, 'constructor', '沒有這個欄位。'],
  ['很長又帶換行的單行文字', { ...VALID, name: `${'a'.repeat(200_000)}\nb` }, 'name', '名稱最多 255 字'],
  ['沒帶時區的時間', { ...VALID, remindAt: '2026-03-01T09:30:00' }, 'remindAt'],
  ['帶偏移的時間', { ...VALID, remindAt: '2026-03-01T09:30:00+08:00' }, 'remindAt'],
  ['超過上限的陣列', { ...VALID, lines: Array.from({ length: 101 }, () => ({ name: 'Line' })) }, 'lines', '最多 100 項。'],
  ['陣列裡物件的欄位', { ...VALID, lines: [{ name: 'Line' }, { name: ' ' }] }, 'lines[1].name'],
  ['陣列裡的 null', { ...VALID, lines: [null] }, 'lines[0]'],
  ['不是布林的布林', { ...VALID, details: { ...DETAILS, isUrgent: 'true' } }, 'details.isUrgent'],
  ['剛好等於開區間下限的數字', { ...VALID, details: { ...DETAILS, weight: 0 } }, 'details.weight', '重量要大於 0'],
  ['剛好等於開區間上限的數字', { ...VALID, details: { ...DETAILS, weight: 100 } }, 'details.weight', '要小於 100。'],
  ['可空列舉沒列出的值', { ...VALID, details: { ...DETAILS, kind: 'paused' } }, 'details.kind'],
  ['不可空的列舉送 null', { ...VALID, details: { ...DETAILS, size: null } }, 'details.size'],
  ['可空物件裡的欄位', { ...VALID, details: { ...DETAILS, place: { name: '', status: 'open' } } }, 'details.place.name', '這個欄位必填。'],
  ['可空物件裡契約沒有的欄位', { ...VALID, details: { ...DETAILS, place: { name: 'Taipei', status: 'open', nmae: 'x' } } }, 'details.place.nmae', '沒有這個欄位。'],
  ['太少的陣列', { ...VALID, details: { ...DETAILS, statuses: [] } }, 'details.statuses', '至少要 1 項。'],
  ['陣列裡沒列出的列舉值', { ...VALID, details: { ...DETAILS, statuses: ['paused'] } }, 'details.statuses[0]'],
  ['陣列裡格式錯的 uuid', { ...VALID, details: { ...DETAILS, ownerIds: [OWNER, 'x'] } }, 'details.ownerIds[1]'],
  ['陣列裡沒有的日期', { ...VALID, details: { ...DETAILS, days: ['2026-02-30'] } }, 'details.days[0]'],
  ['陣列裡沒帶時區的時間', { ...VALID, details: { ...DETAILS, times: ['2026-03-01T09:30:00'] } }, 'details.times[0]'],
  ['太短的密碼', { ...VALID, details: { ...DETAILS, secret: 'short' } }, 'details.secret', '至少要 8 個字。'],
  ['缺必填的陣列', without(VALID, 'lines'), 'lines', '這個欄位必填。'],
  ['缺必填的物件', { ...VALID, details: without(DETAILS, 'place') }, 'details.place', '這個欄位必填。'],
]

// With one more than the contract's maximum limit, which runProbe adds.
const BAD_QUERIES: readonly (readonly [name: string, query: string, field: string])[] = [
  ['limit=0', 'limit=0', 'limit'],
  ['不是數字的 limit', 'limit=ten', 'limit'],
  ['重複的 limit', 'limit=1&limit=2', 'limit'],
  ['負的 offset', 'offset=-1', 'offset'],
  ['minQuantity=-1', 'minQuantity=-1', 'minQuantity'],
  ['minQuantity=1001', 'minQuantity=1001', 'minQuantity'],
  ['空字串的 name', 'name=', 'name'],
  ['換行的 name', `name=${encodeURIComponent('Probe\nitem')}`, 'name'],
  ['帶 NUL 的 name', 'name=a%00b', 'name'],
  ['超長的 name', `name=${'x'.repeat(256)}`, 'name'],
  ['沒列出的列舉值', 'status=paused', 'status'],
  ['數字的列舉值', 'status=0', 'status'],
  ['陣列裡格式錯的 uuid', `ids=${OWNER}&ids=x`, 'ids[1]'],
  ['不是布林的布林', 'hasNote=1', 'hasNote'],
  ['沒列出的排序', 'sort=best', 'sort'],
  ['沒帶時區的時間', 'updatedSince=2026-03-01T09:30:00', 'updatedSince'],
  ['帶偏移的時間', `updatedSince=${encodeURIComponent('2026-03-01T09:30:00+08:00')}`, 'updatedSince'],
]

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)

const fieldOf = (value: unknown, key: string): unknown => (isFields(value) ? value[key] : undefined)

export type Limit = { readonly default: number; readonly maximum: number }

// The list's page sizes, which each project sets in its contract (components/parameters.yaml): read
// from the contract bundled with its $refs followed.
export const limitOf = (contract: unknown): Limit => {
  const parameters = fieldOf(fieldOf(fieldOf(fieldOf(contract, 'paths'), ITEMS), 'get'), 'parameters')
  const limit = Array.isArray(parameters) ? parameters.find((p) => fieldOf(p, 'name') === 'limit' && fieldOf(p, 'in') === 'query') : undefined
  const [byDefault, maximum] = ['default', 'maximum'].map((key) => fieldOf(fieldOf(limit, 'schema'), key))
  if (typeof byDefault !== 'number' || typeof maximum !== 'number') {
    throw new Error(`The contract's GET ${ITEMS} has no query parameter limit with a default and a maximum`)
  }
  return { default: byDefault, maximum }
}

// Where the core is, and the token sent with every request.
export type Core = { readonly url: string; readonly token: string | undefined }

// Runs SQL on the database the core uses.
export type Database = (sql: string) => void

const send = async (core: Core, method: string, path: string, body?: unknown): Promise<Answer> => {
  const response = await fetch(`${core.url}${path}`, {
    method,
    headers: {
      ...(core.token === undefined ? {} : { Authorization: `Bearer ${core.token}` }),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  try {
    return { status: response.status, body: text === '' ? undefined : JSON.parse(text) }
  } catch {
    return { status: response.status, body: text }
  }
}

const shown = (value: unknown): string => JSON.stringify(value)?.slice(0, 200) ?? 'undefined'

const statusOf = (answer: Answer, expected: number): string | undefined =>
  answer.status === expected ? undefined : `回 ${answer.status}，應該是 ${expected}：${shown(answer.body)}`

// A 400 whose errors name exactly this field, once, and say what was told where that is known.
export const refusalProblem = (answer: Answer, field: string, told?: string): string | undefined => {
  const status = statusOf(answer, 400)
  if (status !== undefined) return status
  const errors = isFields(answer.body) && isFields(answer.body.errors) ? answer.body.errors : {}
  const keys = Object.keys(errors)
  if (keys.length !== 1 || keys[0] !== field) return `errors 的 key 是 ${shown(keys)}，應該只有 ${field}`
  const texts = errors[field]
  const isSaid = Array.isArray(texts) && texts.length === 1 && (told === undefined || texts[0] === told)
  return isSaid ? undefined : `${field} 的錯誤是 ${shown(texts)}，應該只有一句${told === undefined ? '' : `「${told}」`}`
}

// Times are compared as instants: either core may write fractions of a second.
const sameTime = (actual: unknown, expected: unknown): boolean =>
  typeof actual === 'string' && typeof expected === 'string' && UTC_TIME.test(actual) && Date.parse(actual) === Date.parse(expected)

const differs = (actual: unknown, expected: unknown, key: string): boolean =>
  TIMES.includes(key) && typeof expected === 'string' ? !sameTime(actual, expected) : !isDeepStrictEqual(actual, expected)

// What is wrong with an item: a field the contract does not list, null where it does not allow
// null, an id that is no uuid, a time without Z. Given what was sent (or read before), also each
// field that differs from it, and an optional field it left out that the item still has.
export const itemProblems = (actual: unknown, expected?: Fields): readonly string[] => {
  if (!isFields(actual)) return [`不是物件：${shown(actual)}`]
  const keys = Object.keys(actual)
  const shape = [
    ...keys.filter((key) => !ITEM_FIELDS.includes(key)).map((key) => `多了契約沒列的 ${key}`),
    ...keys.filter((key) => actual[key] === null && !NULLABLE.includes(key)).map((key) => `${key} 是 null：沒有值的選填欄位應該不送`),
    ...(typeof actual.id === 'string' && UUID.test(actual.id) ? [] : [`id 是 ${shown(actual.id)}`]),
    ...['createdAt', 'updatedAt']
      .filter((key) => typeof actual[key] !== 'string' || !UTC_TIME.test(actual[key]))
      .map((key) => `${key} 是 ${shown(actual[key])}，應該是 Z 結尾的 UTC`),
  ]
  if (expected === undefined) return shape
  const values = Object.keys(expected)
    .filter((key) => differs(actual[key], expected[key], key))
    .map((key) => (key in actual ? `${key} 是 ${shown(actual[key])}，應該是 ${shown(expected[key])}` : `少了 ${key}`))
  const left = OPTIONAL.filter((key) => !(key in expected) && key in actual && actual[key] !== null)
  return [...shape, ...values, ...left.map((key) => `${key} 應該不送，卻是 ${shown(actual[key])}`)]
}

const pageOf = (answer: Answer): { readonly items: readonly unknown[]; readonly total: number } | undefined =>
  isFields(answer.body) && Array.isArray(answer.body.items) && typeof answer.body.total === 'number'
    ? { items: answer.body.items, total: answer.body.total }
    : undefined

// Sends every case to the core at base, which answers lists with the contract's limit; what it got
// wrong, each line naming the case.
export const runProbe = async (core: Core, limit: Limit, database: Database): Promise<readonly string[]> => {
  const failures: string[] = []
  const expect = (name: string, problems: string | readonly string[] | undefined): void => {
    for (const problem of typeof problems === 'string' ? [problems] : (problems ?? [])) failures.push(`${name}：${problem}`)
  }

  for (const [name, body, field, told] of BAD_BODIES) expect(`新增時${name}`, refusalProblem(await send(core, 'POST', ITEMS, body), field, told))
  const several = await send(core, 'POST', ITEMS, { ...without(VALID, 'name'), nmae: 'x', quantity: 1001 })
  const named400 = isFields(several.body) && isFields(several.body.errors) ? Object.keys(several.body.errors).toSorted().join() : ''
  expect('新增時三個欄位都錯', statusOf(several, 400) ?? (named400 === 'name,nmae,quantity' ? undefined : `errors 的 key 是 ${named400}`))
  const tooMany = `limit=${limit.maximum + 1}`
  for (const [name, query, field] of [[tooMany, tooMany, 'limit'] as const, ...BAD_QUERIES]) {
    expect(`列表的${name}`, refusalProblem(await send(core, 'GET', `${ITEMS}?${query}`), field))
  }
  expect('新增時欄位名稱只有半個表情符號', statusOf(await send(core, 'POST', ITEMS, { ...VALID, '\ud800': 1 }), 400))
  expect('讀取時版本不對的 id', refusalProblem(await send(core, 'GET', `${ITEMS}/12345678-1234-0000-0000-123456789abc`), 'id'))
  expect('契約沒有的動作', statusOf(await send(core, 'DELETE', ITEMS), 405))
  expect('讀取時格式錯的 id', refusalProblem(await send(core, 'GET', `${ITEMS}/not-a-uuid`), 'id'))
  const stranger: Core = { ...core, token: undefined }
  expect('沒有登入就讀要登入的', statusOf(await send(stranger, 'GET', `${ITEMS}/total`), 401))
  expect('沒有登入時不先說輸入哪裡錯', statusOf(await send(stranger, 'GET', `${ITEMS}/total?x=1`), 401))
  expect('沒有登入就新增公開的', refusalProblem(await send(stranger, 'POST', ITEMS, without(VALID, 'name')), 'name'))
  expect('沒有登入就讀公開的', statusOf(await send(stranger, 'GET', ITEMS), 200))
  const counted = await send(core, 'GET', `${ITEMS}/total`)
  expect('固定的路徑在有參數的旁邊', statusOf(counted, 200) ?? (typeof fieldOf(counted.body, 'total') === 'number' ? undefined : `回 ${shown(counted.body)}`))
  expect('讀取不存在的 id', statusOf(await send(core, 'GET', `${ITEMS}/${UNKNOWN_ID}`), 404))

  const all = await send(core, 'GET', `${ITEMS}?limit=${limit.maximum}`)
  const before = pageOf(all)
  if (before === undefined) return [...failures, `列表沒有回 { items, total }，後面的項目沒辦法比對：回 ${all.status}：${shown(all.body)}`]
  // The development database keeps earlier runs' items. The filters' own cases below name it when
  // these are no page.
  const archived = `status=archived&limit=${limit.maximum}`
  const named = `name=${encodeURIComponent(VALID.name)}&limit=${limit.maximum}`
  const archivedBefore = pageOf(await send(core, 'GET', `${ITEMS}?${archived}`))?.total ?? 0
  const namedBefore = pageOf(await send(core, 'GET', `${ITEMS}?${named}`))?.total ?? 0

  const created = await send(core, 'POST', ITEMS, VALID)
  expect('新增', statusOf(created, 201) ?? itemProblems(created.body, { ...VALID, version: 1 }))
  const long = '😀'.repeat(255)
  const padded = await send(core, 'POST', ITEMS, { ...VALID, name: ` ${long}\u3000\n`, note: ' kept ', quantity: 0, lines: [{ name: ' Line ' }] })
  expect('新增時單行文字前後有空白', statusOf(padded, 201) ?? itemProblems(padded.body, { ...VALID, name: long, note: ' kept ', quantity: 0, lines: [{ name: 'Line' }] }))
  const detailed = { ...VALID, details: DETAILS }
  const createdDetailed = await send(core, 'POST', ITEMS, detailed)
  expect('新增時契約准的每一種寫法', statusOf(createdDetailed, 201) ?? itemProblems(createdDetailed.body, { ...detailed, reminder: { at: fieldOf(createdDetailed.body, 'remindAt') }, lineNames: ['First line'] }))
  const nullPlace = { ...VALID, details: { ...DETAILS, kind: 'active', place: null } }
  const createdNull = await send(core, 'POST', ITEMS, nullPlace)
  expect('新增時可空的物件送 null', statusOf(createdNull, 201) ?? itemProblems(createdNull.body, nullPlace))
  const bare = { ...without(VALID, 'note'), status: 'archived', remindAt: null, nextStatus: null }
  const createdBare = await send(core, 'POST', ITEMS, bare)
  expect('新增時選填欄位不送、可空的欄位送 null', statusOf(createdBare, 201) ?? itemProblems(createdBare.body, { ...bare, reminder: null, version: 1 }))
  if (!isFields(created.body) || typeof created.body.id !== 'string') return [...failures, '新增沒有回 id，後面的項目沒辦法比對']
  const item = `${ITEMS}/${created.body.id}`

  const read = await send(core, 'GET', item)
  expect('讀取', statusOf(read, 200) ?? itemProblems(read.body, created.body))

  const ids = [created, createdBare].map(({ body }) => String(fieldOf(body, 'id')))
  for (const [sort, expected] of [['', ids.toReversed()], ['&sort=oldest', ids]] as const) {
    const found = pageOf(await send(core, 'GET', `${ITEMS}?${ids.map((id) => `ids=${id}`).join('&')}${sort}`))?.items.map((entry) => fieldOf(entry, 'id'))
    expect(`列表的陣列篩選和排序${sort}`, isDeepStrictEqual(found, expected) ? undefined : `是 ${shown(found)}，應該是 ${shown(expected)}`)
  }
  const noted = pageOf(await send(core, 'GET', `${ITEMS}?hasNote=false&ids=${ids.join('&ids=')}`))?.items.map((entry) => fieldOf(entry, 'id'))
  expect('列表的布林篩選', isDeepStrictEqual(noted, ids.slice(1)) ? undefined : `是 ${shown(noted)}`)

  const change = { ...without(VALID, 'note'), name: 'Renamed', remindAt: null, nextStatus: null, version: 1 }
  const updated = await send(core, 'PUT', item, change)
  const kept = { id: created.body.id, createdAt: created.body.createdAt }
  expect('更新（沒送的選填欄位清掉）', statusOf(updated, 200) ?? itemProblems(updated.body, { ...change, ...kept, version: 2 }))
  const stale = await send(core, 'PUT', item, { ...change, name: 'Stale' })
  expect('版本對不上的更新', statusOf(stale, 409) ?? (fieldOf(stale.body, 'detail') === '這個項目已經被別人改過' ? undefined : `detail 是 ${shown(fieldOf(stale.body, 'detail'))}`))
  const after = await send(core, 'GET', item)
  expect('版本對不上的更新之後', statusOf(after, 200) ?? itemProblems(after.body, { ...change, ...kept, version: 2 }))
  expect('更新時缺 version', refusalProblem(await send(core, 'PUT', item, without(change, 'version')), 'version'))
  expect('更新時契約沒有的欄位', refusalProblem(await send(core, 'PUT', item, { ...change, nmae: 'x' }), 'nmae', '沒有這個欄位。'))
  expect('更新時 version 是 0', refusalProblem(await send(core, 'PUT', item, { ...change, version: 0 }), 'version'))
  expect('更新時格式錯的 id', refusalProblem(await send(core, 'PUT', `${ITEMS}/not-a-uuid`, change), 'id'))
  expect('更新不存在的 id', statusOf(await send(core, 'PUT', `${ITEMS}/${UNKNOWN_ID}`, change), 404))

  // Five were added. The first was renamed above, and the padded one has its own name; the other three still have VALID's.
  const total = before.total + 5
  const lists: readonly (readonly [name: string, query: string, items: number, total: number, keeps?: (entry: Fields) => boolean])[] = [
    ['列表', '', Math.min(limit.default, total), total],
    ['列表的 limit=1', 'limit=1', 1, total],
    [`列表的 limit=${limit.maximum}`, `limit=${limit.maximum}`, Math.min(limit.maximum, total), total],
    ['列表的 offset 超過總數', `offset=${total}`, 0, total],
    ['列表的列舉篩選', archived, Math.min(limit.maximum, archivedBefore + 1), archivedBefore + 1, (entry) => entry.status === 'archived'],
    ['列表的文字篩選', named, Math.min(limit.maximum, namedBefore + 3), namedBefore + 3, (entry) => entry.name === VALID.name],
    ['列表的文字篩選前後有空白', `name=${encodeURIComponent(` ${VALID.name} `)}&limit=${limit.maximum}`, Math.min(limit.maximum, namedBefore + 3), namedBefore + 3, (entry) => entry.name === VALID.name],
    ['列表的整數篩選', 'minQuantity=1000', 0, 0],
    ['列表的時間篩選', `updatedSince=${encodeURIComponent('2999-01-01T00:00:00Z')}`, 0, 0],
  ]
  for (const [name, query, items, count, keeps] of lists) {
    const answer = await send(core, 'GET', `${ITEMS}${query === '' ? '' : `?${query}`}`)
    const page = pageOf(answer)
    if (answer.status !== 200 || page === undefined) {
      expect(name, statusOf(answer, 200) ?? `不是 { items, total }：${shown(answer.body)}`)
      continue
    }
    if (page.items.length !== items || page.total !== count) expect(name, `${page.items.length} 筆、total ${page.total}，應該是 ${items} 筆、total ${count}`)
    for (const entry of page.items) {
      expect(name, itemProblems(entry))
      if (keeps !== undefined && isFields(entry) && !keeps(entry)) expect(name, `篩出了不符合的 ${shown(entry)}`)
    }
  }

  // Saved before the contract's limits were made tighter: it is still read, alone and in the list.
  const old = { name: 'x'.repeat(300), quantity: 5000 }
  database(`update probe_items set name = '${old.name}', quantity = ${old.quantity} where id = '${created.body.id}'`)
  const readOld = await send(core, 'GET', item)
  expect('讀取不合現在限制的舊資料', statusOf(readOld, 200) ?? itemProblems(readOld.body, old))
  const listedOld = await send(core, 'GET', `${ITEMS}?ids=${created.body.id}`)
  expect('列表有不合現在限制的舊資料', statusOf(listedOld, 200) ?? itemProblems(pageOf(listedOld)?.items[0], old))
  database(`delete from probe_items where id = '${created.body.id}'`)
  return failures
}

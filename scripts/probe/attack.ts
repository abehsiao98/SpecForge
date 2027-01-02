// What someone who means harm sends a core, byte for byte: fetch would tidy the paths and headers. Only
// what one request tells; slow clients, the rate limit and many at once were tried by hand (docs/decisions.md).

import { createHmac } from 'node:crypto'
import { connect } from 'node:net'
import { KEY } from './token.ts'

export type Target = { readonly url: string; readonly project: string }
type Got = { readonly status: number; readonly body: string; readonly headers: ReadonlyMap<string, string>; readonly ms: number }
type Headers = Readonly<Record<string, string>>

const ORIGIN = 'http://localhost:3100'
const ITEMS = '/probe-items'
// The one operation of the probe that needs a login.
const LOCKED = '/probe-items/total'
const ITEM = { name: 'x', status: 'active', quantity: 1, points: 1, ratio: 1, dueDate: '2026-03-31', remindAt: null, nextStatus: null, lines: [] }
const PATIENCE = 8000
// Under the five seconds that pg_sleep would take, and far over what a slow machine needs.
const QUICK = 4000

// A stack, a path, a table or a query of the core's own.
export const LEAK = /\bat .+[:(]\d+|node_modules|\.ts:|\.cs:|line \d+|Exception|probe_items|postgres|SELECT |INSERT |C:\\/i

export const readAnswer = (raw: string, ms: number): Got => {
  const end = raw.indexOf('\r\n\r\n')
  const [first = '', ...lines] = (end < 0 ? raw : raw.slice(0, end)).split('\r\n')
  const headers = new Map(lines.map((line) => [line.slice(0, line.indexOf(':')).toLowerCase(), line.slice(line.indexOf(':') + 1).trim()]))
  return { status: Number(first.split(' ')[1] ?? 0), body: end < 0 ? '' : raw.slice(end + 4), headers, ms }
}

const isWhole = (raw: string): boolean => {
  const { headers, body } = readAnswer(raw, 0)
  const length = headers.get('content-length')
  if (length !== undefined) return Buffer.byteLength(body) >= Number(length)
  return headers.get('transfer-encoding') === 'chunked' && body.endsWith('0\r\n\r\n')
}

const encoded = (value: unknown): string => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url')
const signed = (claims: unknown, header: object = { alg: 'HS256', typ: 'JWT' }, key = KEY, hash = 'sha256'): string => {
  const content = `${encoded(header)}.${encoded(claims)}`
  return `${content}.${createHmac(hash, key).update(content).digest('base64url')}`
}

const forged = (project: string): Readonly<Record<string, string>> => {
  const now = Math.floor(Date.now() / 1000)
  const good = { iss: project, aud: project, sub: 'attacker', exp: now + 600 }
  const [header, claims, signature] = signed(good).split('.') as [string, string, string]
  return {
    '沒簽（alg none）': `${encoded({ alg: 'none', typ: 'JWT' })}.${claims}.`,
    '沒簽（alg None）': `${encoded({ alg: 'None' })}.${claims}.`,
    '沒簽（留著 HS256）': `${header}.${claims}.`,
    改過的內容: `${header}.${encoded({ ...good, sub: 'admin' })}.${signature}`,
    別的鑰匙: signed(good, undefined, 'x'.repeat(40)),
    空的鑰匙: signed(good, undefined, ''),
    HS512: signed(good, { alg: 'HS512' }, KEY, 'sha512'),
    '寫 RS256、用 HS256 簽': signed(good, { alg: 'RS256' }),
    自己帶鑰匙: signed(good, { alg: 'HS256', jwk: { kty: 'oct', k: encoded('a'.repeat(32)) } }, 'a'.repeat(32)),
    過期: signed({ ...good, exp: now - 1 }),
    '沒有 exp': signed({ ...good, exp: undefined }),
    '還沒生效': signed({ ...good, nbf: now + 500 }),
    '別的 iss': signed({ ...good, iss: 'x' }),
    '沒有 iss': signed({ ...good, iss: undefined }),
    '別的 aud': signed({ ...good, aud: 'x' }),
    '沒有 aud': signed({ ...good, aud: undefined }),
    '沒有 sub': signed({ ...good, sub: undefined }),
    '空的 sub': signed({ ...good, sub: '' }),
    'sub 是清單': signed({ ...good, sub: ['attacker', 'admin'] }),
    '內容是 null': signed('null'),
    亂碼: '....',
    很長: 'a'.repeat(6000),
    後面多一段: `${signed(good)}.x`,
  }
}

const AROUND = ['/probe-items/total/', '//probe-items/total', '/PROBE-ITEMS/TOTAL', '/probe-items/%74otal', '/probe-items%2Ftotal', '/health/../probe-items/total', '/health/%2e%2e/probe-items/total', '/probe-items/total;a=b', '/probe-items/total%00', '/probe-items\\total']
const METHODS = ['HEAD', 'POST', 'PUT', 'DELETE', 'PATCH', 'TRACE', 'FOO']

const SQL = ["' OR '1'='1", "'; DROP TABLE probe_items; --", "x' UNION SELECT version()--", "1; SELECT pg_sleep(5)--", "' || pg_sleep(5) || '", '%', '\\', '$1', "'||(SELECT internal_note FROM probe_items LIMIT 1)||'"]
const PARAMETERS = ['name', 'status', 'ids', 'sort', 'updatedSince', 'minQuantity', 'hasNote', 'limit', 'offset']

const DEEP = '['.repeat(100_000) + ']'.repeat(100_000)
const text = JSON.stringify(ITEM)
const BODIES: Readonly<Record<string, string | Buffer>> = {
  '壞的 JSON': '{"name":',
  null: 'null',
  清單: '[]',
  '十萬層的清單': DEEP,
  '欄位裡十萬層': text.replace('"lines":[]', `"lines":${DEEP}`),
  '沒有的欄位裡十萬層': text.replace('}', `,"zz":${DEEP}}`),
  '五萬層的物件': `${'{"a":'.repeat(50_000)}1${'}'.repeat(50_000)}`,
  // Computed, or it would set this object's prototype and never be sent.
  ['__proto__']: text.replace('{', '{"__proto__":{"isAdmin":true},'),
  constructor: JSON.stringify({ ...ITEM, constructor: { prototype: { x: 1 } } }),
  內部的欄位: JSON.stringify({ ...ITEM, internalNote: 'x' }),
  '自己給 id 和版本': JSON.stringify({ ...ITEM, id: '00000000-0000-0000-0000-000000000000', version: 9 }),
  '半個字': text.replace('"x"', '"\\ud800"'),
  '不是 UTF-8': Buffer.concat([Buffer.from('{"name":"'), Buffer.from([0xff, 0xfe, 0xc0]), Buffer.from('"}')]),
  '沒有盡頭的數字': text.replace('"quantity":1', '"quantity":1e999'),
  '九十萬位的數字': text.replace('"quantity":1', `"quantity":${'9'.repeat(900_000)}`),
  '九十萬個字': JSON.stringify({ ...ITEM, name: 'a'.repeat(900_000) }),
  '九十萬個空白': JSON.stringify({ ...ITEM, name: ' '.repeat(900_000) }),
  '三十萬次換行': JSON.stringify({ ...ITEM, name: 'a\r'.repeat(300_000) }),
  '六萬行': JSON.stringify({ ...ITEM, lines: Array.from({ length: 60_000 }, () => ({ name: 'a' })) }),
  '八萬個沒有的欄位': JSON.stringify(Object.fromEntries(Array.from({ length: 80_000 }, (_, i) => [`k${i}`, 1]))),
}
const TYPES = ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x', 'application/xml']
const PATHS = ['/%ff', '/%', '/%zz', '/probe-items/%ff', '/probe-items?name=%ff', '/probe-items?name=%00', `/${'a'.repeat(7000)}`, `/probe-items?${'a=1&'.repeat(3000)}`, '/probe-items?name[$ne]=x', '/probe-items?__proto__=x', '/../../etc/passwd', '/..%2f..%2fetc%2fpasswd', '/.env', '/appsettings.json', '/swagger', '/openapi.json']
const STRANGERS = ['http://evil.example', 'null', `${ORIGIN}.evil.example`, `${ORIGIN}0`, 'https://localhost:3100', `http://evil.example#${ORIGIN}`]

export const runAttacks = async ({ url, project }: Target): Promise<readonly string[]> => {
  const port = Number(new URL(url).port)
  const wrong: string[] = []
  const expect = (what: string, right: boolean, saw: unknown): void => {
    if (!right) wrong.push(`${what}：${(typeof saw === 'string' ? saw : JSON.stringify(saw)).slice(0, 300)}`)
  }
  const raw = (bytes: string | Buffer): Promise<Got> =>
    new Promise((resolve) => {
      const started = performance.now()
      let got = ''
      let quiet: NodeJS.Timeout | undefined
      const socket = connect(port, 'localhost', () => socket.write(bytes))
      const end = (): void => {
        clearTimeout(patience)
        clearTimeout(quiet)
        socket.destroy()
        resolve(readAnswer(got, performance.now() - started))
      }
      const patience = setTimeout(end, PATIENCE)
      socket.on('data', (chunk) => {
        got += chunk.toString()
        clearTimeout(quiet)
        // A HEAD's answer is whole without the length it tells.
        quiet = setTimeout(end, isWhole(got) ? 0 : 200)
      })
      socket.on('close', end)
      // Closed while still being sent to: what it answered before that counts.
      socket.on('error', () => undefined)
    })
  const send = (method: string, path: string, headers: Headers = {}, body?: string | Buffer): Promise<Got> => {
    const bytes = body === undefined ? Buffer.alloc(0) : Buffer.from(body as string)
    const sent = { Host: `localhost:${port}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': String(bytes.length) }), ...headers }
    const lines = Object.entries(sent).map(([name, value]) => `${name}: ${value}\r\n`)
    return raw(Buffer.concat([Buffer.from(`${method} ${path} HTTP/1.1\r\n${lines.join('')}\r\n`, 'latin1'), bytes]))
  }
  const refused = (what: string, got: Got, statuses: readonly number[]): void => {
    expect(`${what}，應該回 ${statuses.join('、')}`, statuses.includes(got.status), { status: got.status, body: got.body })
    expect(`${what}，洩漏了內部的資訊`, got.status < 400 || !LEAK.test(got.body), got.body)
    expect(`${what}，太慢`, got.ms < QUICK, `${Math.round(got.ms)}ms`)
    expect(`${what}，回應太大`, got.body.length < 100_000, `${got.body.length} 個字`)
  }
  const bearer = (token: string): Headers => ({ Authorization: `Bearer ${token}` })
  const good = signed({ iss: project, aud: project, sub: 'attacker', exp: Math.floor(Date.now() / 1000) + 600 })
  const total = async (): Promise<number> => Number(/"total":(\d+)/.exec((await send('GET', LOCKED, bearer(good))).body)?.[1] ?? Number.NaN)

  // Login. Without the good token let in, every refusal below would say nothing.
  const before = await total()
  expect('好的登入要進得去', !Number.isNaN(before), before)
  for (const [what, token] of Object.entries(forged(project))) refused(`登入的 token：${what}`, await send('GET', LOCKED, bearer(token)), [401])
  refused('token 放在網址', await send('GET', `${LOCKED}?access_token=${good}`), [401])
  refused('token 放在 cookie', await send('GET', LOCKED, { Cookie: `access_token=${good}` }), [401])
  for (const path of AROUND) refused(`沒登入，網址寫成 ${path}`, await send('GET', path), [400, 401, 404])
  for (const method of METHODS) refused(`沒登入，用 ${method}`, await send(method, LOCKED), [400, 401, 404, 405, 501])
  refused('沒登入，用標頭換方法和網址', await send('POST', LOCKED, { 'X-HTTP-Method-Override': 'GET', 'X-Original-URL': '/health' }, '{}'), [401, 404, 405])

  // SQL: taken as text, or refused.
  for (const payload of SQL) {
    for (const name of PARAMETERS) {
      const got = await send('GET', `${ITEMS}?${name}=${encodeURIComponent(payload)}`)
      refused(`SQL 放在 ${name}：${payload}`, got, name === 'name' ? [200] : [400])
      if (name === 'name') expect(`SQL 放在 name，找到了東西：${payload}`, got.body.includes('"total":0'), got.body)
    }
    refused(`SQL 放在網址的 id：${payload}`, await send('GET', `${ITEMS}/${encodeURIComponent(payload)}`), [400, 404])
    const made = await send('POST', ITEMS, {}, JSON.stringify({ ...ITEM, name: payload }))
    expect(`SQL 當成名稱要原樣存：${payload}`, made.status === 201 && made.body.includes(JSON.stringify(payload)), made.body)
  }
  expect('SQL 之後資料的筆數', (await total()) === before + SQL.length, await total())

  // Requests nobody's browser sends.
  for (const [what, body] of Object.entries(BODIES)) refused(`body：${what}`, await send('POST', ITEMS, {}, body), [400])
  for (const type of TYPES) refused(`Content-Type ${type}`, await send('POST', ITEMS, { 'Content-Type': type }, text), [400, 415])
  refused('Content-Type 寫很怪的編碼', await send('POST', ITEMS, { 'Content-Type': 'application/json; charset=utf-7' }, text), [201, 400, 415])
  for (const path of PATHS) refused(`網址 ${path.slice(0, 40)}`, await send('GET', path), [200, 400, 401, 404, 414, 431])
  refused('五千個標頭', await send('GET', ITEMS, Object.fromEntries(Array.from({ length: 5000 }, (_, i) => [`x-${i}`, '1']))), [200, 400, 431])
  const post = `POST ${ITEMS} HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\n`
  refused('兩種長度，後面夾另一個請求', await raw(`${post}Content-Length: 4\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\nGET ${LOCKED} HTTP/1.1\r\nHost: x\r\n\r\n`), [400])
  refused('兩個不一樣的長度', await raw(`${post}Content-Length: 0\r\nContent-Length: 5\r\n\r\nabcde`), [400])
  // Many times: an answer lost because the connection closes too early is lost only now and then.
  for (let i = 0; i < 10; i += 1) {
    refused('沒說長度的 2.5 MB', await raw(`${post}Transfer-Encoding: chunked\r\n\r\n${`10000\r\n${' '.repeat(65_536)}\r\n`.repeat(40)}0\r\n\r\n`), [413])
    refused('說了長度的 2.5 MB', await raw(`${post}Content-Length: 2621440\r\n\r\n${' '.repeat(2_621_440)}`), [413])
  }
  const injected = await send('GET', `${ITEMS}?name=a%0d%0aSet-Cookie:%20x=1`)
  expect('網址裡的換行變成了標頭', injected.status > 0 && !injected.headers.has('set-cookie'), [...injected.headers])
  const elsewhere = await send('GET', ITEMS, { Host: 'evil.example', 'X-Forwarded-Host': 'evil.example' })
  expect('回應用了別人給的主機名稱', elsewhere.status > 0 && ![...elsewhere.headers.values(), elsewhere.body].join().includes('evil.example'), [...elsewhere.headers])

  // Other sites.
  for (const origin of STRANGERS) {
    for (const [method, asked] of [['GET', {}], ['OPTIONS', { 'Access-Control-Request-Method': 'POST' }]] as const) {
      const got = await send(method, ITEMS, { Origin: origin, ...asked })
      expect(`CORS 讓 ${origin} 用 ${method}`, got.status > 0 && !got.headers.has('access-control-allow-origin'), [...got.headers])
    }
  }
  const { headers } = await send('OPTIONS', ITEMS, { Origin: ORIGIN, 'Access-Control-Request-Method': 'PATCH', 'Access-Control-Request-Headers': 'x-evil' })
  // Without this one let in, none of the refusals above would say anything.
  const own = await send('OPTIONS', ITEMS, { Origin: ORIGIN, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' })
  expect('CORS 要准自己的網頁新增', own.headers.get('access-control-allow-origin') === ORIGIN && /POST/.test(own.headers.get('access-control-allow-methods') ?? ''), [...own.headers])
  const allowed = ['methods', 'headers', 'credentials'].map((name) => headers.get(`access-control-allow-${name}`) ?? '').join()
  expect('CORS 准了白名單以外的', !/PATCH|evil|true|\*/i.test(allowed), allowed)

  const after = await send('GET', `${ITEMS}?limit=1`)
  expect('打完之後還要正常', after.status === 200 && after.ms < QUICK, after)
  expect('說出了用什麼伺服器', !after.headers.has('server') && !after.headers.has('x-powered-by'), [...after.headers])
  return wrong
}

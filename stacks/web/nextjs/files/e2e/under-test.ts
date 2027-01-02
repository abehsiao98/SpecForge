import { AsyncLocalStorage } from 'node:async_hooks'
import { subscribe } from 'node:diagnostics_channel'
import { IncomingMessage } from 'node:http'

// Loaded into the web's server under test, before Next.

// A page that prints today prints the example's day, as the browser does. Only while it answers a
// request; the server's own timers keep the real time.
const asked = new AsyncLocalStorage<number | undefined>()
const RealDate = Date
const now = (): number => asked.getStore() ?? RealDate.now()

globalThis.Date = new Proxy(RealDate, {
  construct: (target, given: readonly unknown[], type) => {
    const made: unknown = Reflect.construct(target, given.length === 0 ? [now()] : given, type)
    if (!(made instanceof RealDate)) throw new Error('Not a date')
    return made
  },
  apply: () => new RealDate(now()).toString(),
  get: (target, name, receiver): unknown =>
    name === 'now' ? now : Reflect.get(target, name, receiver),
})

RealDate.prototype.constructor = globalThis.Date

const momentOf = ({ headers }: IncomingMessage): number | undefined => {
  const at = /(?:^|; )acceptance-now=([^;]+)/.exec(headers.cookie ?? '')?.[1]
  return at === undefined ? undefined : RealDate.parse(decodeURIComponent(at))
}

// Node says so just before it hands the request on.
subscribe('http.server.request.start', (message) => {
  if (typeof message !== 'object' || message === null || !('request' in message)) return
  if (message.request instanceof IncomingMessage) asked.enterWith(momentOf(message.request))
})

// What the server asks the core goes through the tests' gate, which sees it and can cut it off.
const { ACCEPTANCE_API: api = '', ACCEPTANCE_GATE: gate = '' } = process.env
const realFetch = globalThis.fetch
globalThis.fetch = (input, init) => {
  const request = new Request(input, init)
  return realFetch(
    request.url.startsWith(`${api}/`)
      ? new Request(request.url.replace(api, gate), request)
      : request,
  )
}

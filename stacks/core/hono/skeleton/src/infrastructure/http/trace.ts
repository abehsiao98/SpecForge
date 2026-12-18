import { randomBytes } from 'node:crypto'
import type { Context } from 'hono'

const TRACE_ID = 'traceId'

// A request's trace id: the X-Request-Id header, the ProblemDetails `traceId` and every log line
// about the request. The core makes it, as a W3C trace id (32 hex digits); a client cannot pick it.
export const startTrace = (c: Context): string => {
  const traceId = randomBytes(16).toString('hex')
  c.set(TRACE_ID, traceId)
  return traceId
}

export const traceIdOf = (c: Context): string => {
  const traceId: unknown = c.get(TRACE_ID)
  return typeof traceId === 'string' ? traceId : startTrace(c)
}

type Level = 'info' | 'warn' | 'error'

// One JSON object per line, so a log collector reads the fields without parsing text. Never a
// request's query string, body or credentials, nor a database error's message: Drizzle writes the
// query's parameters into it.
export const log = (level: Level, fields: Readonly<Record<string, unknown>>): void => {
  const line = JSON.stringify({ time: new Date().toISOString(), level, ...fields })
  if (level === 'error') console.error(line)
  else console.log(line)
}

import { randomBytes } from 'node:crypto'
import type { Context } from 'hono'

const TRACE_ID = 'traceId'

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

// Never a request's query string, body or credentials, nor an error's message: it can carry values.
export const log = (level: Level, fields: Readonly<Record<string, unknown>>): void => {
  const line = JSON.stringify({ time: new Date().toISOString(), level, ...fields })
  if (level === 'error') console.error(line)
  else console.log(line)
}

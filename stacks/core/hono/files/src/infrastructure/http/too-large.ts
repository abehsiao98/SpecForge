import { IncomingMessage } from 'node:http'
import { setImmediate } from 'node:timers/promises'
import type { Context } from 'hono'
import { problemResponse } from './problem.ts'

// What may still be on its way when the answer is known.
const MAX_LEFT_BYTES = 16 * 1024 * 1024

// Until the rest has come in, which is thrown away, or there is too much of it.
const received = async (incoming: IncomingMessage, patienceMs: number): Promise<void> => {
  // By then it is wrapped in a stream, which pauses it when nobody reads that.
  await setImmediate()
  await new Promise<void>((resolve) => {
    if (incoming.readableEnded || incoming.destroyed) {
      resolve()
      return
    }
    let left = 0
    const end = (): void => {
      clearTimeout(timer)
      incoming.pause()
      resolve()
    }
    const timer = setTimeout(end, patienceMs)
    incoming.removeAllListeners('data')
    incoming.on('data', (chunk: Buffer) => {
      left += chunk.length
      if (left > MAX_LEFT_BYTES) end()
    })
    incoming.once('end', end)
    incoming.once('close', end)
    incoming.resume()
  })
}

// A connection closed while the client still sends takes the answer with it: the user would be told that
// the server cannot be reached. So the rest is let in first.
export const tooLargeResponse =
  (patienceMs: number) =>
  async (c: Context): Promise<Response> => {
    const env: unknown = c.env
    if (typeof env === 'object' && env !== null && 'incoming' in env) {
      if (env.incoming instanceof IncomingMessage) await received(env.incoming, patienceMs)
    }
    c.header('Connection', 'close')
    return problemResponse(c, 413)
  }

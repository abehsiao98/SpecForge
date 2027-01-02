import { once } from 'node:events'
import { createServer } from 'node:http'
import { buffer } from 'node:stream/consumers'

// Told of each request; false cuts it off, as if the core were gone.
type Watcher = (method: string, url: string) => boolean
export type Gate = {
  readonly url: string
  readonly watch: (by: Watcher) => void
  readonly close: () => Promise<void>
}

// Between the web's server and the core: what a page fetches before it reaches the browser.
export const openGate = async (api: string): Promise<Gate> => {
  let isLetIn: Watcher = () => true
  const server = createServer((request, response) => {
    const { method = 'GET', url = '/', headers } = request
    const pass = async (): Promise<void> => {
      if (!isLetIn(method, `${api}${url}`)) {
        request.socket.destroy()
        return
      }
      const body = method === 'GET' || method === 'HEAD' ? {} : { body: await buffer(request) }
      const given = Object.entries(headers).flatMap(([name, value]) =>
        value === undefined || /^(host|connection|content-length|transfer-encoding)$/.test(name)
          ? []
          : [[name, String(value)] as [string, string]],
      )
      const answer = await fetch(`${api}${url}`, { method, headers: given, ...body })
      const kept = [...answer.headers].filter(
        ([name]) => !/^(connection|content-encoding|content-length|transfer-encoding)$/.test(name),
      )
      response.writeHead(answer.status, Object.fromEntries(kept))
      response.end(Buffer.from(await answer.arrayBuffer()))
    }
    pass().catch(() => request.socket.destroy())
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('The gate has no port')
  return {
    url: `http://127.0.0.1:${address.port}`,
    watch: (by) => {
      isLetIn = by
    },
    close: async () => {
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
    },
  }
}

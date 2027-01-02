import { client } from '@{{PROJECT_NAME}}/contracts'
import { API_BASE_URL } from './config'
import { toApiError } from './problem'

// While the server waits, the visitor sees nothing: the browser then asks again itself.
const SERVER_PATIENCE = 5000

const backend = new URL(API_BASE_URL).origin
// A call that fails throws, also one made without TanStack Query: nobody has to look for an error.
client.setConfig({ baseUrl: API_BASE_URL, throwOnError: true })
// A call may still name another host (its own baseUrl, setConfig): it is refused before it is sent.
client.interceptors.request.use((request) => {
  if (new URL(request.url).origin !== backend) {
    throw new Error(`Only ${backend} may be called (G-3)`)
  }
  if (typeof window !== 'undefined') return request
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(SERVER_PATIENCE)])
  return new Request(request, { signal })
})
client.interceptors.error.use(toApiError)

export * from '@{{PROJECT_NAME}}/contracts'
export * from '@{{PROJECT_NAME}}/contracts/react-query'

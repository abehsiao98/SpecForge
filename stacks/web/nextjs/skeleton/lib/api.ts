import { client } from '@{{PROJECT_NAME}}/contracts'
import { API_BASE_URL } from './config'

const backend = new URL(API_BASE_URL).origin
client.setConfig({ baseUrl: API_BASE_URL })
// A call may still name another host (its own baseUrl, setConfig): it is refused before it is sent.
client.interceptors.request.use((request) => {
  if (new URL(request.url).origin === backend) return request
  throw new Error(`Only ${backend} may be called (G-3)`)
})

export * from '@{{PROJECT_NAME}}/contracts'
export * from '@{{PROJECT_NAME}}/contracts/react-query'

import { client } from '@{{PROJECT_NAME}}/contracts'
import { API_BASE_URL } from './config'

// The one place the backend's address is set (security.md G-1, G-3). The app calls the backend only
// through what this file exports, so the address is always set first.
const backend = new URL(API_BASE_URL).origin
client.setConfig({ baseUrl: API_BASE_URL })
// A call may still name another host (its own baseUrl, setConfig): it is refused before it is sent.
client.interceptors.request.use((request) => {
  if (new URL(request.url).origin === backend) return request
  throw new Error(`Only ${backend} may be called (G-3)`)
})

export * from '@{{PROJECT_NAME}}/contracts'

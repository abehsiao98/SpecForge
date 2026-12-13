import { client } from '@{{PROJECT_NAME}}/contracts'

// The one place the backend's address is set, from the environment (security.md G-1, G-3). The app
// calls the backend only through what this file exports, so the address is always set first.
const baseUrl = process.env['NEXT_PUBLIC_API_BASE_URL']
if (baseUrl === undefined || baseUrl === '') throw new Error('NEXT_PUBLIC_API_BASE_URL is required')
const backend = new URL(baseUrl).origin
client.setConfig({ baseUrl })
// A call may still name another host (its own baseUrl, setConfig): it is refused before it is sent.
client.interceptors.request.use((request) => {
  if (new URL(request.url).origin === backend) return request
  throw new Error(`Only ${backend} may be called (G-3)`)
})

export * from '@{{PROJECT_NAME}}/contracts'

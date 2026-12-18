import type { MiddlewareHandler } from 'hono'

// security.md §3, plus the CSP for a pure JSON API.
const HEADERS: Readonly<Record<string, string>> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '0',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Permitted-Cross-Domain-Policies': 'none',
  // A pure JSON API: an endpoint that serves HTML needs its own CSP.
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
}
const HSTS = 'max-age=31536000; includeSubDomains'
// Only over HTTPS (browsers ignore it otherwise), never on localhost.
const HSTS_EXCLUDED_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]'])

const wantsHsts = (url: string): boolean => {
  const { protocol, hostname } = new URL(url)
  return protocol === 'https:' && !HSTS_EXCLUDED_HOSTS.has(hostname)
}

// Applied after next(): the headers land on every response, error and 404 responses included.
export const securityHeaders =
  (opts: { readonly isProduction: boolean }): MiddlewareHandler =>
  async (c, next) => {
    await next()
    for (const [name, value] of Object.entries(HEADERS)) c.res.headers.set(name, value)
    // Nothing is cached unless the route says so (security.md §3).
    if (!c.res.headers.has('Cache-Control')) c.res.headers.set('Cache-Control', 'no-store')
    if (opts.isProduction && wantsHsts(c.req.url)) {
      c.res.headers.set('Strict-Transport-Security', HSTS)
    }
  }

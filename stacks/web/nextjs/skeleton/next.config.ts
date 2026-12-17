import type { NextConfig } from 'next'

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-XSS-Protection', value: '0' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  // Leaves script/style loading alone: Next's inline runtime would need per-request nonces.
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
]

const nextConfig: NextConfig = {
  // The web tests run a dev server of their own beside `just dev`'s (playwright.config.ts).
  distDir: process.env['NEXT_DIST_DIR'] ?? '.next',
  // Only TypeScript becomes a page or route: the lint and the type checks read nothing else.
  pageExtensions: ['tsx', 'ts'],
  poweredByHeader: false,
  headers: async () => [{ source: '/(.*)', headers: securityHeaders }],
  // Otherwise next dev writes an AGENTS.md of its own that tells agents to follow Next's upgrade
  // reminders: versions change only when the user decides.
  agentRules: false,
  experimental: { agentUpgrade: false },
}

export default nextConfig

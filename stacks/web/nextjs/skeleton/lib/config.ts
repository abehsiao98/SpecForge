import { z } from 'zod'

// The web's settings, checked when this file loads (instrumentation.ts loads it when the server starts):
// a wrong value stops there with the reason. No other file reads the environment.
const parsed = z.object({ NEXT_PUBLIC_API_BASE_URL: z.url({ protocol: /^https?$/ }) }).safeParse({
  // Named in full: `next build` writes a NEXT_PUBLIC_ value into the code only where it is named.
  NEXT_PUBLIC_API_BASE_URL: process.env['NEXT_PUBLIC_API_BASE_URL'],
})
if (!parsed.success) {
  throw new Error(`Invalid environment configuration:\n${z.prettifyError(parsed.error)}`)
}

// The backend's address (security.md G-1, G-3).
export const API_BASE_URL = parsed.data.NEXT_PUBLIC_API_BASE_URL

// The business's time zone (techstack.md): a project constant, not a setting, and the core's is the
// same one. Times are shown and read in it, not in the browser's.
export const BUSINESS_TIME_ZONE = '{{BUSINESS_TIME_ZONE}}'

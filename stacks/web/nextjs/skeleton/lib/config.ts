import { z } from 'zod'

const parsed = z.object({ NEXT_PUBLIC_API_BASE_URL: z.url({ protocol: /^https?$/ }) }).safeParse({
  // Named in full: `next build` writes a NEXT_PUBLIC_ value into the code only where it is named.
  NEXT_PUBLIC_API_BASE_URL: process.env['NEXT_PUBLIC_API_BASE_URL'],
})
if (!parsed.success) {
  throw new Error(`Invalid environment configuration:\n${z.prettifyError(parsed.error)}`)
}

export const API_BASE_URL = parsed.data.NEXT_PUBLIC_API_BASE_URL

// While `next build` runs, the pages that are the same for everyone are made once and kept.
export const IS_BUILDING = process.env['NEXT_PHASE'] === 'phase-production-build'

// A project constant, not a setting: the core's is the same one, and times are shown and read in it.
export const BUSINESS_TIME_ZONE = '{{BUSINESS_TIME_ZONE}}'

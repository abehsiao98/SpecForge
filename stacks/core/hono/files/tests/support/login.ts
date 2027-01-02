import { sign } from 'hono/jwt'
import { DEV_JWT_KEY, JWT_PARTY } from '../../src/config.ts'

const HOUR = 3600
const now = (): number => Math.floor(Date.now() / 1000)

export const tokenOf = (
  claims: Readonly<Record<string, unknown>>,
  key: string = DEV_JWT_KEY,
): Promise<string> => sign({ iss: JWT_PARTY, aud: JWT_PARTY, ...claims }, key, 'HS256')

export const inAnHour = (): number => now() + HOUR
export const justNow = (): number => now() - 2

// The probes' routes are not in the contract, so they need a token too.
export const loggedIn = async (): Promise<{ readonly Authorization: string }> => ({
  Authorization: `Bearer ${await tokenOf({ sub: 'baseline', exp: inAnHour() })}`,
})

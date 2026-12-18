// Checks the settings when the server starts, so a wrong value stops `next dev` with the reason. Not
// from next.config.ts: `next typegen` (in `just check`) loads that too, without .env.development.
export const register = async (): Promise<void> => {
  await import('./lib/config')
}

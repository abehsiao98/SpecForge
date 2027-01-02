// Checks the settings when the server starts: next.config.ts cannot, as `next typegen` loads it without .env.
export const register = async (): Promise<void> => {
  await import('./lib/config')
}

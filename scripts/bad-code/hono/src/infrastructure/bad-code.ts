import { emptyCatch } from '../features/BadCode/Do/bad-code.ts' // ✗ boundaries/dependencies

export const fromInfrastructure = emptyCatch

export const hidesError = async (run: () => Promise<number>): Promise<number> => {
  try {
    return await run()
  } catch { // ✗ no-restricted-syntax
    return 0
  }
}
const cache = new Map<string, number>() // ✗ no-restricted-syntax
export const remembers = (key: string): void => {
  cache.set(key, Date.now()) // ✗ no-restricted-properties
}
export const forgets = (run: () => Promise<void>): void => {
  void run() // ✗ @typescript-eslint/no-floating-promises
}

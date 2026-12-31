export const hidesError = async (run: () => Promise<number>): Promise<number> => {
  try {
    return await run()
  } catch { // ✗ no-restricted-syntax
    return 0
  }
}
export const cast = (value: unknown): string => value as string // ✗ @typescript-eslint/no-unsafe-type-assertion
export const now = () => new Date() // ✗ no-restricted-syntax
export const stamp = () => Date.now() // ✗ no-restricted-properties
export const calls = async (url: string) => fetch(url) // ✗ no-restricted-globals
export const written = (time: Date) => time.toISOString() // ✓

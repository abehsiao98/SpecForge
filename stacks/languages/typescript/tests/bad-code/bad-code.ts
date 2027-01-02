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
export const clone = (value: unknown): unknown => JSON.parse(JSON.stringify(value)) // ✗ no-restricted-syntax
export const sorted = (list: string[]) => list.sort() // ✗ no-restricted-syntax
export const waited = (value: Promise<number>) => value.then((n) => n + 1) // ✗ no-restricted-syntax
export const dropsFailures = async (jobs: readonly Promise<void>[]): Promise<void> => {
  await Promise.allSettled(jobs) // ✗ no-restricted-syntax
}
export const guessable = () => Math.random() // ✗ no-restricted-syntax
import { err } from './result.js' // ✗ no-restricted-syntax
export const wrongEnding = err
class Base {}
export class Child extends Base {} // ✗ no-restricted-syntax
export const utcDay = (time: Date) => time.toISOString().slice(0, 10) // ✗ no-restricted-syntax
export type Writable = { name: string } // ✗ no-restricted-syntax
export type WritableList = { readonly tags: string[] } // ✗ no-restricted-syntax
export { cast as default } // ✗ no-restricted-syntax
export let shared = 0 // ✗ no-restricted-syntax
export function declared(): number { // ✗ func-style
  return 1
}
export interface Shape { readonly name: string } // ✗ @typescript-eslint/consistent-type-definitions
export const shown = (shape: Shape) => `${shape}` // ✗ @typescript-eslint/restrict-template-expressions
export const kind = (size: 'big' | 'small'): string => {
  switch (size) { // ✗ @typescript-eslint/switch-exhaustiveness-check
    case 'big':
      return 'x'
  }
  return 'y'
}
// @ts-expect-error ✗ @typescript-eslint/ban-ts-comment
export const hiddenType: string = 1
export const run = (text: string): unknown => eval(text) // ✗ lint/security/noGlobalEval
export const made = new Function('return 1') // ✗ @typescript-eslint/no-implied-eval
/** @public */ // ✗ no-warning-comments
export const unusedOnPurpose = 1
/* biome-ignore lint: x */ // ✗ no-warning-comments
export const quiet = 1

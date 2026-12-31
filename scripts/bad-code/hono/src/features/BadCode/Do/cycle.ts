import { back } from './cycle-back.ts' // ✗ lint/suspicious/noImportCycles

export const again = (n: number): number => (n > 0 ? back(n - 1) : 0)

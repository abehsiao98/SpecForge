import { again } from './cycle.ts' // ✗ lint/suspicious/noImportCycles

export const back = (n: number): number => again(n)

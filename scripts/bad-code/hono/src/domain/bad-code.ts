import { emptyCatch } from '../features/BadCode/Do/bad-code.ts' // ✗ boundaries/dependencies
import { sql } from 'drizzle-orm' // ✗ no-restricted-imports
import { ok } from './errors.js' // ✗ no-restricted-syntax

export const wrongEnding = ok
export const database = sql
export const fromDomain = emptyCatch

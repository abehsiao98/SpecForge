import { emptyCatch } from '../features/BadCode/Do/bad-code.ts' // ✗ boundaries/dependencies
import { loadConfig } from '../config.ts' // ✗ boundaries/dependencies
import { sql } from 'drizzle-orm' // ✗ no-restricted-imports
import { ok } from './errors.js' // ✗ no-restricted-syntax

export const wrongEnding = ok
export const database = sql
export const fromDomain = emptyCatch
export const settings = loadConfig
export const asked = async () => await fetch('https://example.com/rates') // ✗ no-restricted-globals

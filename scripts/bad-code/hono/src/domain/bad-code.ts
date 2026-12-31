import { emptyCatch } from '../features/BadCode/Do/bad-code.ts' // ✗ boundaries/dependencies

import { ok } from './errors.js' // ✗ no-restricted-syntax

export const wrongEnding = ok
export const fromDomain = emptyCatch

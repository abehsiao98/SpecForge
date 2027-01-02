import { Hono } from 'hono'
import { operation } from '../../../infrastructure/http/operation.ts'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'
import { alsoOnlyHere } from './needless.ts'

// Reached from here, so that knip reads needless.ts instead of reporting the whole file.
export const route: RouteFactory = () => operation('getProbeItem', ({ c }) => c.text(String(alsoOnlyHere(1)))) // ✗ no-restricted-syntax
export const ownRoute: RouteFactory = () => new Hono().get('/x', (c) => c.notFound()) // ✗ TS2739
export const notInContract = () => operation('doBadCode', ({ c }) => c.notFound()) // ✗ TS2345
export const answersAnother = () => operation('getProbeItem', ({ answer }) => answer({ items: [], total: 0 })) // ✗ TS2353
export const readsAnother = () => operation('getProbeItem', ({ c, query }) => c.redirect(query.status)) // ✗ TS18048
export const answersNothing = () => operation('getProbeItem', ({ answer }) => answer()) // ✗ TS2554
export const keepsOldNote = () =>
  operation('updateProbeItem', ({ c, body }) => (body.note === undefined ? c.notFound() : c.notFound())) // ✗ @typescript-eslint/no-unnecessary-condition

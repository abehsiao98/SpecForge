import { Hono } from 'hono'
import type { RouteFactory } from '../../../infrastructure/routing/types.ts'
import { alsoOnlyHere } from './needless.ts'

// Reached from here, so that knip reads needless.ts instead of reporting the whole file.
export const route: RouteFactory = () =>
  new Hono()
    .get(`/bad-code/${alsoOnlyHere(1)}`, (c) => c.notFound()) // ✗ contract-routes
    .all('/bad-code/any', (c) => c.notFound()) // ✗ contract-routes

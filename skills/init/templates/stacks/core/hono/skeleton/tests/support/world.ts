import { setWorldConstructor, World } from '@cucumber/cucumber'
import type { Hono } from 'hono'
import type { Database } from '../../src/infrastructure/db/client.ts'

// One World per scenario, reached as `this` in steps and hooks. The Before hook (hooks.ts) sets app
// and db; steps keep the last response. Read a field through assert.ok (node:assert), which narrows
// away `undefined`: a missing one means a hook or an earlier step did not run.
// Tests take assertions from node:assert, not @<project>/shared: Biome sorts @<project>/… among the
// other @scope imports (@cucumber/…, @testcontainers/…), so their order would depend on the name.
export class AppWorld extends World {
  app: Hono | undefined
  db: Database | undefined
  response: Response | undefined
}

setWorldConstructor(AppWorld)

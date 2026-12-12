import { setWorldConstructor, World } from '@cucumber/cucumber'
import type { Hono } from 'hono'
import type { Database } from '../../src/infrastructure/db/client.ts'

// Tests assert with node:assert, not @<project>/shared: Biome would order that import by the name.
export class AppWorld extends World {
  app: Hono | undefined
  db: Database | undefined
  response: Response | undefined
}

setWorldConstructor(AppWorld)

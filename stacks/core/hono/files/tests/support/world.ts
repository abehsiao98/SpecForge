import { setWorldConstructor, World } from '@cucumber/cucumber'
import type { Hono } from 'hono'
import type { Database } from '../../src/infrastructure/db/client.ts'
import type { Clock } from '../../src/infrastructure/time/clock.ts'

// Tests assert with node:assert, not @<project>/shared: Biome would order that import by the name.
export class AppWorld extends World {
  app: Hono | undefined
  db: Database | undefined
  clock: Clock | undefined
  // Until 現在時間是… sets it, so a scenario does not turn red once its dates have passed.
  now = Temporal.Instant.from('2000-01-01T00:00:00Z')
  response: Response | undefined
}

setWorldConstructor(AppWorld)

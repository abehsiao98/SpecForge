import { setWorldConstructor, World } from '@cucumber/cucumber'
import type { Hono } from 'hono'
import type { Database } from '../../src/infrastructure/db/client.ts'
import type { Clock } from '../../src/infrastructure/time/clock.ts'

// Tests assert with node:assert, not @<project>/shared: Biome would order that import by the name.
export class AppWorld extends World {
  app: Hono | undefined
  db: Database | undefined
  // The app's clock reads `now`, which 現在時間是… sets. Until then it stands at 2000-01-01T00:00Z, so a
  // scenario does not turn red once a date in it has passed.
  clock: Clock | undefined
  now = Temporal.Instant.from('2000-01-01T00:00:00Z')
  response: Response | undefined
}

setWorldConstructor(AppWorld)

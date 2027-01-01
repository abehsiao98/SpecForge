import api from '@{{PROJECT_NAME}}/contracts/api.json' with { type: 'json' }
import { createApp } from '../../src/app.ts'
import { loadConfig } from '../../src/config.ts'
import { createDatabase } from '../../src/infrastructure/db/client.ts'
import { systemClock } from '../../src/infrastructure/time/clock.ts'

// Run by lint: fails on a route the contract does not have. It never connects to the database.
if (import.meta.main) {
  const config = loadConfig({ NODE_ENV: 'test' })
  const { db, close } = createDatabase(config)
  const app = await createApp({ config, db, clock: systemClock })
  await close()
  const inContract = new Set(
    Object.entries(api.paths).flatMap(([path, operations]) =>
      Object.keys(operations).map(
        (method) => `${method.toUpperCase()} ${path.replaceAll(/\{(\w+)\}/g, ':$1')}`,
      ),
    ),
  )
  const extra = app.routes
    // Our own middleware covers every path; a slice's .all() or .mount() is no operation of the contract.
    .filter(({ method, path }) => method !== 'ALL' || path !== '/*')
    .map(({ method, path }) => `${method} ${path}`)
    .filter((route) => !inContract.has(route))
  if (extra.length > 0) {
    throw new Error(
      `Not in the contract: ${[...new Set(extra)].join(', ')}. Add the operation to specs/truth/contracts first.`,
    )
  }
}

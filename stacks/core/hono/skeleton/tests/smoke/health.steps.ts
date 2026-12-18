import assert from 'node:assert/strict'
import { Given, Then, When } from '@cucumber/cucumber'
import { createApp } from '../../src/app.ts'
import { loadConfig } from '../../src/config.ts'
import { createDatabase } from '../../src/infrastructure/db/client.ts'
import { systemClock } from '../../src/infrastructure/time/clock.ts'
import type { AppWorld } from '../support/world.ts'

// Nothing listens on port 1.
const UNREACHABLE = 'postgres://postgres:none@127.0.0.1:1/none'

Given('the server is running', function (this: AppWorld) {
  assert.ok(this.app, 'No app: the Before hook did not run')
})

When('I send a GET request to {string}', async function (this: AppWorld, path: string) {
  assert.ok(this.app, 'No app: the Before hook did not run')
  this.response = await this.app.request(path)
})

// The connection is refused at once on Linux, after about 2 seconds on Windows.
When(
  'I send a GET request to {string} while the database cannot be reached',
  { timeout: 20_000 },
  async function (this: AppWorld, path: string) {
    const unreachable = createDatabase(UNREACHABLE)
    try {
      const app = await createApp({
        config: loadConfig({ NODE_ENV: 'test', DATABASE_URL: UNREACHABLE }),
        db: unreachable.db,
        clock: systemClock,
      })
      this.response = await app.request(path)
    } finally {
      await unreachable.close()
    }
  },
)

Then('the response status should be {int}', function (this: AppWorld, status: number) {
  assert.ok(this.response, 'No response captured')
  assert.equal(this.response.status, status)
})

Then('the response body should contain {string}', async function (this: AppWorld, text: string) {
  assert.ok(this.response, 'No response captured')
  // Read a clone, so later steps can read the body again.
  const body = await this.response.clone().text()
  assert.ok(body.includes(text), `Expected the body to contain "${text}", got: ${body}`)
})

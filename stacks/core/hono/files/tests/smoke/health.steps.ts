import assert from 'node:assert/strict'
import { Given, Then, When } from '@cucumber/cucumber'
import { createApp } from '../../src/app.ts'
import { loadConfig } from '../../src/config.ts'
import { createDatabase } from '../../src/infrastructure/db/client.ts'
import type { AppWorld } from '../support/world.ts'

const UNREACHABLE = 'postgres://postgres:none@127.0.0.1:1/none'

Given('the server is running', function (this: AppWorld) {
  assert.ok(this.app, 'No app: the Before hook did not run')
})

When('I send a GET request to {string}', async function (this: AppWorld, path: string) {
  assert.ok(this.app, 'No app: the Before hook did not run')
  this.response = await this.app.request(path)
})

When(
  'I send a GET request to {string} while the database cannot be reached',
  { timeout: 20_000 },
  async function (this: AppWorld, path: string) {
    assert.ok(this.clock, 'No clock: the Before hook did not run')
    const config = loadConfig({ NODE_ENV: 'test', DATABASE_URL: UNREACHABLE })
    const unreachable = createDatabase(config)
    try {
      // createApp sets the row clock for the whole process: the scenario's clock keeps it.
      const app = await createApp({ config, db: unreachable.db, clock: this.clock })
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
  const body = await this.response.clone().text()
  assert.ok(body.includes(text), `Expected the body to contain "${text}", got: ${body}`)
})

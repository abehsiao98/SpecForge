import { Given, When, Then } from '@cucumber/cucumber'
import { strict as assert } from 'node:assert'
import type { CustomWorld } from '../support/world.js'

Given('the server is running', function (this: CustomWorld) {
  // No-op: app is available via import after hooks.ts starts container
})

When('I send a GET request to {string}', async function (this: CustomWorld, path: string) {
  const { app } = await import('../../src/app.js')
  this.lastResponse = await app.request(path)
  this.lastBody = (await this.lastResponse.clone().json().catch(() => ({}))) as Record<string, unknown> // CAST: unknown JSON parsed to record for assertion access
})

Then('the response status should be {int}', function (this: CustomWorld, status: number) {
  assert.equal(this.lastResponse.status, status)
})

Then('the response body should contain {string}', function (this: CustomWorld, text: string) {
  const body = JSON.stringify(this.lastBody)
  assert.ok(body.includes(text), `Expected body to contain "${text}", got: ${body}`)
})

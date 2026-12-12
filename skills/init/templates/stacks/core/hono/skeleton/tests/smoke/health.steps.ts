import assert from 'node:assert/strict'
import { Given, Then, When } from '@cucumber/cucumber'
import type { AppWorld } from '../support/world.ts'

// Same sentences as the .NET core's HealthSteps.cs, so tests/smoke/health.feature reads the same.

Given('the server is running', function (this: AppWorld) {
  // The Before hook (tests/support/hooks.ts) builds a fresh app for every scenario.
  assert.ok(this.app, 'No app: the Before hook did not run')
})

When('I send a GET request to {string}', async function (this: AppWorld, path: string) {
  assert.ok(this.app, 'No app: the Before hook did not run')
  this.response = await this.app.request(path)
})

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

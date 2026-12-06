import { Given, When, Then } from '@cucumber/cucumber'
import { strict as assert } from 'node:assert'
import type { CustomWorld } from '../support/world.js'

const BASE_URL = process.env['BASE_URL'] ?? 'http://localhost:3000'

Given('the app is running', function (this: CustomWorld) {
  // No-op: Next.js dev server auto-started by hooks.ts
})

When('I navigate to {string}', async function (this: CustomWorld, path: string) {
  this.lastResponse = await this.page.goto(`${BASE_URL}${path}`, { waitUntil: 'networkidle' })
})

Then('the page should redirect to {string}', function (this: CustomWorld, expectedPath: string) {
  const url = new URL(this.page.url())
  assert.ok(
    url.pathname.startsWith(expectedPath),
    `Expected redirect to "${expectedPath}", got "${url.pathname}"`,
  )
  assert.ok(
    this.lastResponse?.ok(),
    `Expected final page to be 200, got ${this.lastResponse?.status()}`,
  )
})

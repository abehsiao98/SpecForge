import assert from 'node:assert/strict'
import { Then } from '@cucumber/cucumber'
import type { AppWorld } from '../support/world.ts'

Then('bad code: nothing', function (this: AppWorld) {}) // ✗ no-restricted-syntax
Then('bad code: a constant', function (this: AppWorld) {
  assert.ok(true) // ✗ no-restricted-syntax
})
Then('bad code: only if', function (this: AppWorld) {
  if (this.response) assert.equal(this.response.status, 200) // ✗ no-restricted-syntax
})
Then('bad code: hidden', function (this: AppWorld) {
  try {
    assert.equal(this.response?.status, 200)
  } catch { // ✗ no-restricted-syntax
    return
  }
})
Then('bad code: skipped', function (this: AppWorld) {
  return 'skipped' // ✗ no-restricted-syntax
})

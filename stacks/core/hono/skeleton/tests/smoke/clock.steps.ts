import assert from 'node:assert/strict'
import { Then } from '@cucumber/cucumber'
import type { AppWorld } from '../support/world.ts'

// security.md G-8: never edit this file or specs/baseline/ to make a test pass.

// today() of the clock the Before hook gives the app.
Then(
  "today's date in the business time zone should be {string}",
  function (this: AppWorld, date: string) {
    assert.ok(this.clock, 'No clock: the Before hook did not run')
    assert.equal(this.clock.today(), date)
  },
)

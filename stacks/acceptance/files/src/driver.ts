import type { Value } from './bindings.ts'
import type { Given, Scenario, Then, When } from './plan.ts'

// What each way of operating the product gives run.ts: the API for a core, a browser for the web.
export type Driver = {
  readonly start: (scenario: Scenario, now: string) => Promise<void>
  readonly setNow: (now: string) => Promise<void>
  // Before the first When, once the data is there.
  readonly begin: (who: string) => Promise<void>
  readonly act: (step: Given | When) => Promise<void>
  readonly checkOutcome: (step: When, rejected: boolean) => Promise<void>
  // What a Then does before its checks: asks the API again, opens the page.
  readonly prepare: (step: Then) => Promise<void>
  readonly check: (step: Then, name: string, wanted: Value, isRetry: boolean) => Promise<void>
  // Something there now, which "not there" must refuse; undefined when there is nothing.
  readonly present: (step: Then, name: string) => Promise<Value | undefined>
  readonly finish: (scenario: Scenario) => Promise<void>
  // Checks no example is written for, once the examples have run.
  readonly extras: (run: (scenario: Scenario) => Promise<void>) => Promise<readonly string[]>
  // What it could not look at: said, not red.
  readonly notes: () => readonly string[]
  readonly close: () => Promise<void>
}

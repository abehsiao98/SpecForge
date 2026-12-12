import { test as base, createBdd } from 'playwright-bdd'

// Add shared per-scenario fixtures via base.extend({ ... }); step files import Given/When/Then from here.
export const test = base.extend({})

export const { Given, When, Then } = createBdd(test)

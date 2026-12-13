import { client } from '@{{PROJECT_NAME}}/contracts'
import { test as base, createBdd } from 'playwright-bdd'

// Steps that set up data call the test core (playwright.config.ts starts it) through this client.
client.setConfig({ baseUrl: 'http://localhost:5100' })

// Add shared per-scenario fixtures via base.extend({ ... }); step files import Given/When/Then from here.
export const test = base.extend({})

export const { Given, When, Then, BeforeScenario } = createBdd(test)

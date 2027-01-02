import { client } from '@{{PROJECT_NAME}}/contracts'
import { test as base, createBdd } from 'playwright-bdd'

client.setConfig({ baseUrl: 'http://localhost:5100' })

export const test = base.extend({})

export const { Given, When, Then, BeforeScenario } = createBdd(test)

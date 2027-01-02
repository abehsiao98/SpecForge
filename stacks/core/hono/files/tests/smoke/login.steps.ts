import assert from 'node:assert/strict'
import { Given, Then, When } from '@cucumber/cucumber'
import { createApp } from '../../src/app.ts'
import { DEV_JWT_KEY, JWT_PARTY, loadConfig } from '../../src/config.ts'
import { forbidden } from '../../src/domain/errors.ts'
import { userIdOf } from '../../src/infrastructure/http/login.ts'
import { appErrorResponse } from '../../src/infrastructure/http/problem.ts'
import { inAnHour, justNow, tokenOf } from '../support/login.ts'
import type { AppWorld } from '../support/world.ts'

// security.md G-8: never edit this file or specs/baseline/ to make a test pass.

const PATH = '/login-probe'
const USER = { sub: 'user-4711' }
const CLAIMS = { ...USER, iss: JWT_PARTY, aud: JWT_PARTY }

const encoded = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url')

const changed = async (): Promise<string> => {
  const [header, , signature] = (await tokenOf({ ...USER, exp: inAnHour() })).split('.')
  return [header, encoded({ ...CLAIMS, sub: 'someone-else', exp: inAnHour() }), signature].join('.')
}

// Each token that must be refused, by its name in the feature.
const REFUSED: Readonly<Record<string, () => Promise<string | undefined>>> = {
  'no token': () => Promise.resolve(undefined),
  'a token signed with another key': () =>
    tokenOf({ ...USER, exp: inAnHour() }, 'another-key-of-at-least-32-characters'),
  'a token changed after it was signed': changed,
  'a token that is not signed': () =>
    Promise.resolve(
      `${encoded({ alg: 'none', typ: 'JWT' })}.${encoded({ ...CLAIMS, exp: inAnHour() })}.`,
    ),
  'a token issued by another system': () =>
    tokenOf({ ...USER, iss: 'another-system', exp: inAnHour() }),
  'a token meant for another system': () =>
    tokenOf({ ...USER, aud: 'another-system', exp: inAnHour() }),
  'a token that has just expired': () => tokenOf({ ...USER, exp: justNow() }),
  'a token that never expires': () => tokenOf(USER),
  'a token that names no user': () => tokenOf({ exp: inAnHour() }),
}

const call = async (app: AppWorld['app'], token?: string, path = PATH): Promise<Response> => {
  assert.ok(app, 'No app: the Before hook did not run')
  return app.request(
    path,
    token === undefined ? {} : { headers: { Authorization: `Bearer ${token}` } },
  )
}

const addProbes = (app: NonNullable<AppWorld['app']>): void => {
  app.get(PATH, (c) => c.json({ sub: userIdOf(c) }))
  app.get(`${PATH}/refused`, (c) => appErrorResponse(c, forbidden('只有主管可以做這個操作。')))
}

Given('an API the contract does not open to everyone', function (this: AppWorld) {
  assert.ok(this.app, 'No app: the Before hook did not run')
  addProbes(this.app)
})

// NODE_ENV left out is production. The probes never ask the database.
const PRODUCTION = { DATABASE_URL: 'postgres://postgres:none@127.0.0.1:1/none' }

Given('the core runs in production without a login key', async function (this: AppWorld) {
  assert.ok(this.db && this.clock, 'No database or clock: the Before hook did not run')
  const config = loadConfig(PRODUCTION)
  this.app = await createApp({ config, db: this.db, clock: this.clock })
  addProbes(this.app)
})

Then(
  'the core should refuse to start in production with the development login key, naming {string}',
  (name: string) => {
    assert.throws(
      () => loadConfig({ ...PRODUCTION, JWT_KEY: DEV_JWT_KEY }),
      (error: unknown) => error instanceof Error && error.message.includes(name),
    )
  },
)

When('I call it with a valid token of {string}', async function (this: AppWorld, user: string) {
  this.response = await call(this.app, await tokenOf({ sub: user, exp: inAnHour() }))
})

When('I call it as a user who may not do it', async function (this: AppWorld) {
  this.response = await call(
    this.app,
    await tokenOf({ ...USER, exp: inAnHour() }),
    `${PATH}/refused`,
  )
})

When(/^I call it with (no token|a token .+)$/, async function (this: AppWorld, name: string) {
  const token = REFUSED[name]
  assert.ok(token, `No token called "${name}"`)
  this.response = await call(this.app, await token())
})

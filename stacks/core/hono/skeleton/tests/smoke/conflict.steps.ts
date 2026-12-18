import assert from 'node:assert/strict'
import { Given, Then, When } from '@cucumber/cucumber'
import { eq, sql } from 'drizzle-orm'
import { type AnyPgColumn, pgSchema, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { reportConflictsOn } from '../../src/infrastructure/db/conflicts.ts'
import type { AppWorld } from '../support/world.ts'

// security.md G-8: never edit this file or specs/baseline/ to make a test pass.

// A table of the test's own, so the check needs no business table: in its own schema, which the
// scenario cleanup (the public tables) never touches.
const SCHEMA = 'conflict_probe'
const REPEATED = 'repeated-value-4711'
const MISSING_PARENT = '00000000-0000-7000-8000-000000004711'
const PARENT = '00000000-0000-7000-8000-000000004712'
const CHILD = '00000000-0000-7000-8000-000000004713'

const probe = pgSchema(SCHEMA).table(
  'probe',
  {
    id: uuid('id').primaryKey(),
    code: text('code').notNull(),
    parentId: uuid('parent_id').references((): AnyPgColumn => probe.id),
  },
  (t) => [uniqueIndex('probe_code_unique').on(t.code)],
)
reportConflictsOn(probe, { probe_code_unique: 'code' })

type ProbeRow = { readonly id?: string; readonly code: string; readonly parentId?: string }

Given(
  'a probe table whose unique index reports conflicts on the request field {string}',
  async function (this: AppWorld, field: string) {
    const { app, db } = this
    assert.ok(app && db, 'No app: the Before hook did not run')
    assert.equal(field, 'code', 'The probe table maps its unique index to "code"')
    await db.execute(sql`drop schema if exists ${sql.identifier(SCHEMA)} cascade`)
    await db.execute(sql`create schema ${sql.identifier(SCHEMA)}`)
    await db.execute(sql`create table ${probe} (
      id uuid primary key,
      code text not null,
      parent_id uuid references ${probe} (id))`)
    await db.execute(sql`create unique index probe_code_unique on ${probe} (code)`)
    // A route of the test's own: the error reaches the app's error handler as a slice's would.
    app.post('/conflict-probe', async (c) => {
      const row = await c.req.json<ProbeRow>()
      await db.insert(probe).values({ id: crypto.randomUUID(), ...row })
      return c.body(null, 204)
    })
    app.delete('/conflict-probe/:id', async (c) => {
      await db.delete(probe).where(eq(probe.id, c.req.param('id')))
      return c.body(null, 204)
    })
  },
)

const addProbeRow = async (world: AppWorld, row: ProbeRow): Promise<Response> => {
  assert.ok(world.app, 'No app: the Before hook did not run')
  return await world.app.request('/conflict-probe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(row),
  })
}

When('I add two probe rows with the same code', async function (this: AppWorld) {
  assert.equal((await addProbeRow(this, { code: REPEATED })).status, 204, 'The first row is added')
  this.response = await addProbeRow(this, { code: REPEATED })
})

When('I add a probe row whose parent does not exist', async function (this: AppWorld) {
  this.response = await addProbeRow(this, { code: REPEATED, parentId: MISSING_PARENT })
})

When('I remove a probe row that another probe row refers to', async function (this: AppWorld) {
  assert.ok(this.app, 'No app: the Before hook did not run')
  const parent = await addProbeRow(this, { id: PARENT, code: REPEATED })
  assert.equal(parent.status, 204, 'The parent is added')
  const child = await addProbeRow(this, { id: CHILD, code: 'child-4711', parentId: PARENT })
  assert.equal(child.status, 204, 'The child is added')
  this.response = await this.app.request(`/conflict-probe/${PARENT}`, { method: 'DELETE' })
})

const problemOf = async (world: AppWorld): Promise<Record<string, unknown>> => {
  assert.ok(world.response, 'No response captured')
  return (await world.response.clone().json()) as Record<string, unknown>
}

Then('the problem should list the field {string}', async function (this: AppWorld, field: string) {
  const errors = (await problemOf(this))['errors'] as Record<string, unknown> | undefined
  const messages = errors?.[field]
  assert.ok(Array.isArray(messages) && messages.length > 0, `errors.${field} has a message`)
})

Then('the problem should list no field', async function (this: AppWorld) {
  assert.equal((await problemOf(this))['errors'], undefined)
})

Then('the response should name no table, index or value', async function (this: AppWorld) {
  const body = JSON.stringify(await problemOf(this))
  for (const secret of ['probe', REPEATED, MISSING_PARENT, PARENT]) {
    assert.ok(!body.includes(secret), `The response names "${secret}": ${body}`)
  }
})

import assert from 'node:assert/strict'
import { Given, Then, When } from '@cucumber/cucumber'
import { sql } from 'drizzle-orm'
import { pgSchema, text, uuid } from 'drizzle-orm/pg-core'
import { BUSINESS_TIME_ZONE } from '../../src/config.ts'
import { conflict } from '../../src/domain/errors.ts'
import { timestamps, updateVersioned, versioned } from '../../src/infrastructure/db/rows.ts'
import { inTransaction } from '../../src/infrastructure/db/transaction.ts'
import { appErrorResponse } from '../../src/infrastructure/http/problem.ts'
import { loggedIn } from '../support/login.ts'
import type { AppWorld } from '../support/world.ts'

// security.md G-8: never edit this file or specs/baseline/ to make a test pass.

const SCHEMA = 'row_probe'
const PROBE_ROW = '00000000-0000-7000-8000-000000004721'

const BROUGHT_BACK = {
  probeId: '00000000-0000-7000-8000-000000009999',
  createdAt: '1999-01-01T00:00:00.000Z',
  updatedAt: '1999-01-02T00:00:00.000Z',
}

const probe = pgSchema(SCHEMA).table('probe', {
  probeId: uuid().primaryKey(),
  name: text().notNull(),
  ...timestamps,
  ...versioned,
})

Given('a probe table with times and a version', async function (this: AppWorld) {
  const { app, db } = this
  assert.ok(app && db, 'No app: the Before hook did not run')
  // Named as the conventions name them, so a client that names them otherwise fails here.
  await db.execute(sql`drop schema if exists ${sql.identifier(SCHEMA)} cascade`)
  await db.execute(sql`create schema ${sql.identifier(SCHEMA)}`)
  await db.execute(sql`create table ${probe} (
    probe_id uuid primary key,
    name text not null,
    created_at timestamp with time zone not null,
    updated_at timestamp with time zone not null,
    version integer not null)`)
  app.post('/row-probe/rename-all', async (c) => {
    const { name } = await c.req.json<{ readonly name: string }>()
    await db.update(probe).set({ name })
    return c.body(null, 204)
  })
  app.post('/row-probe/in-transaction', async (c) => {
    const { id, name, refused } = await c.req.json<{
      readonly id: string
      readonly name: string
      readonly refused: boolean
    }>()
    const result = await inTransaction(db, async (tx) => {
      await tx.insert(probe).values({ probeId: id, name })
      return refused
        ? ({ ok: false, error: conflict('庫存不足') } as const)
        : ({ ok: true, value: undefined } as const)
    })
    return result.ok ? c.body(null, 204) : appErrorResponse(c, result.error)
  })
  app.post('/row-probe', async (c) => {
    const { id, name } = await c.req.json<{ readonly id: string; readonly name: string }>()
    await db.insert(probe).values({ probeId: id, name })
    return c.body(null, 204)
  })
  app.put('/row-probe/:id', async (c) => {
    const body = await c.req.json<{ readonly name: string; readonly version: number }>()
    const row = await updateVersioned(db, probe, c.req.param('id'), body.version, body)
    return row === undefined ? c.notFound() : c.body(null, 204)
  })
})

const send = async (
  world: AppWorld,
  method: string,
  path: string,
  body: object,
): Promise<Response> => {
  assert.ok(world.app, 'No app: the Before hook did not run')
  return await world.app.request(path, {
    method,
    headers: { ...(await loggedIn()), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

const rowsOf = async (world: AppWorld): Promise<(typeof probe.$inferSelect)[]> => {
  assert.ok(world.db, 'No database: the Before hook did not run')
  return await world.db.select().from(probe)
}

const inBusinessTime = (local: string): string =>
  new Date(
    Temporal.PlainDateTime.from(local).toZonedDateTime(BUSINESS_TIME_ZONE).epochMilliseconds,
  ).toISOString()

When('I add a probe row named {string}', async function (this: AppWorld, name: string) {
  const id = (await rowsOf(this)).length === 0 ? PROBE_ROW : crypto.randomUUID()
  this.response = await send(this, 'POST', '/row-probe', { id, name })
})

When(
  'I rename the probe row to {string}, bringing version {int}',
  async function (this: AppWorld, name: string, version: number) {
    this.response = await send(this, 'PUT', `/row-probe/${PROBE_ROW}`, {
      ...BROUGHT_BACK,
      name,
      version,
    })
  },
)

When('I rename every probe row to {string} at once', async function (this: AppWorld, name: string) {
  this.response = await send(this, 'POST', '/row-probe/rename-all', { name })
})

const addInTransaction = (world: AppWorld, name: string, refused: boolean): Promise<Response> =>
  send(world, 'POST', '/row-probe/in-transaction', { id: PROBE_ROW, name, refused })

When(
  'I add a probe row named {string} in a transaction',
  async function (this: AppWorld, name: string) {
    this.response = await addInTransaction(this, name, false)
  },
)

When(
  'I add a probe row named {string} in a transaction that is then refused',
  async function (this: AppWorld, name: string) {
    this.response = await addInTransaction(this, name, true)
  },
)

Then('no probe row should be stored', async function (this: AppWorld) {
  assert.deepEqual(await rowsOf(this), [])
})

Then(
  'the probe row should be named {string}, added at {string}, changed at {string}, at version {int}',
  async function (this: AppWorld, name: string, added: string, changed: string, version: number) {
    const rows = await rowsOf(this)
    assert.equal(rows.length, 1, 'Expected one probe row')
    const [row] = rows
    assert.deepEqual(
      {
        id: row?.probeId,
        name: row?.name,
        added: row?.createdAt.toISOString(),
        changed: row?.updatedAt.toISOString(),
        version: row?.version,
      },
      {
        id: PROBE_ROW,
        name,
        added: inBusinessTime(added),
        changed: inBusinessTime(changed),
        version,
      },
    )
  },
)

Then(
  'every probe row should be named {string}, changed at {string}, at version {int}',
  async function (this: AppWorld, name: string, changed: string, version: number) {
    const rows = await rowsOf(this)
    assert.ok(rows.length > 1, 'Expected more than one probe row')
    for (const row of rows) {
      assert.deepEqual(
        { name: row.name, changed: row.updatedAt.toISOString(), version: row.version },
        { name, changed: inBusinessTime(changed), version },
      )
    }
  },
)

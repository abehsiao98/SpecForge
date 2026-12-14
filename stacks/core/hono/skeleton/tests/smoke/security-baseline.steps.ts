import assert from 'node:assert/strict'
import { type DataTable, Then, When } from '@cucumber/cucumber'
import type { AppWorld } from '../support/world.ts'

// security.md G-8: never edit this file or specs/baseline/ to make a test pass.

When(
  'I send a GET request to {string} from origin {string}',
  async function (this: AppWorld, path: string, origin: string) {
    assert.ok(this.app, 'No app: the Before hook did not run')
    this.response = await this.app.request(path, { headers: { origin } })
  },
)

When(
  'I send a POST request to {string} with a body of {int} bytes',
  async function (this: AppWorld, path: string, size: number) {
    assert.ok(this.app, 'No app: the Before hook did not run')
    // Declared, as an HTTP client declares it: the limit is checked before the body is read.
    this.response = await this.app.request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(size) },
      body: new Uint8Array(size),
    })
  },
)

Then('the response should carry these headers:', function (this: AppWorld, table: DataTable) {
  assert.ok(this.response, 'No response captured')
  for (const { name, value } of table.hashes()) {
    assert.ok(name !== undefined && value !== undefined, 'Each row needs a name and a value')
    assert.equal(this.response.headers.get(name), value, `Header ${name}`)
  }
})

Then(
  'the response should be a problem with type {string} and title {string}',
  async function (this: AppWorld, type: string, title: string) {
    assert.ok(this.response, 'No response captured')
    // Media type only: the charset parameter differs between frameworks.
    const mediaType = this.response.headers.get('Content-Type')?.split(';')[0]?.trim()
    assert.equal(mediaType, 'application/problem+json')
    // Read a clone, so later steps can read the body again.
    const body = (await this.response.clone().json()) as Record<string, unknown>
    assert.deepEqual(
      { type: body['type'], title: body['title'], status: body['status'] },
      { type, title, status: this.response.status },
    )
  },
)

Then(
  'the response header {string} should be {string}',
  function (this: AppWorld, name: string, value: string) {
    assert.ok(this.response, 'No response captured')
    assert.equal(this.response.headers.get(name), value, `Header ${name}`)
  },
)

Then('the response should not have the header {string}', function (this: AppWorld, name: string) {
  assert.ok(this.response, 'No response captured')
  assert.equal(this.response.headers.get(name), null, `Expected no ${name} header`)
})

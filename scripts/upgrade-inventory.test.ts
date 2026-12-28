import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { filesUnder, sourcesOf, STACKS } from '../skills/new-project/scripts/new-project.ts'
import { loadShared, loadStacks } from '../stacks/registry.ts'
import { type Answer, ask, formatReport, newerThan, pinned, toolsOf } from '../.claude/skills/upgrade-stacks/scripts/upgrade-inventory.ts'

// What each address answers; any other one is a 404.
const answering = (t: TestContext, answers: Readonly<Record<string, unknown>>): void => {
  t.mock.method(globalThis, 'fetch', async (url: string | URL) =>
    String(url) in answers ? Response.json(answers[String(url)]) : new Response('', { status: 404 }),
  )
}
const hub = (name: string, major: number): string =>
  `https://hub.docker.com/v2/namespaces/library/repositories/${name}/tags?page_size=100&name=${major}.`
const tags = (...names: readonly string[]): unknown => ({ next: null, results: names.map((name) => ({ name })) })

const modules = await loadShared(STACKS)
const stacks = await loadStacks(STACKS, modules)

test('every version stacks/ writes is asked about, also of what only /build-product installs', () => {
  const pins = pinned(modules, stacks)
  const names = pins.map(({ ecosystem, name }) => `${ecosystem} ${name}`)
  for (const name of ['npm tailwindcss', 'npm @hey-api/openapi-ts', 'nuget xunit', 'nuget dotnet-ef', 'docker postgres']) {
    assert.ok(names.includes(name), `${name} is missing`)
  }

  // What new-project's own readers of the version files find. They only report ranges, so write
  // each version as one.
  const sources = sourcesOf(modules, stacks)
  const written = [...modules.map((m) => m.skeleton), ...stacks.flatMap((s) => [s.skeleton, s.root])].flatMap((dir) =>
    filesUnder(dir, ['node_modules', 'bin', 'obj'])
      .filter((path) => basename(path) !== 'package.json')
      .flatMap((path) => {
        const file = join(dir, path)
        const held = sources.filter((source) => source.holds(file))
        if (held.length === 0) return []
        const text = readFileSync(file, 'utf8').replace(/\d+(\.\d+)+/g, '^$&')
        return held.flatMap((source) => source.ranges(file, text)).map(([name]) => name)
      }),
  )
  assert.ok(written.length > 0)
  assert.deepEqual(written.filter((name) => !pins.some((pin) => pin.name === name)), [])
})

test('the tools come with the versions the project files write for them', () => {
  const tools = toolsOf(modules, stacks)
  for (const start of ['pnpm：', 'pnpm（package.json）：', 'node（package.json）：', '.NET SDK（global.json）：']) {
    assert.ok(tools.some((line) => line.startsWith(start) && /\d/.test(line)), `${start} is missing from\n${tools.join('\n')}`)
  }
})

test('newerThan gives the newest that should still work and the newest of all, and says which may not', () => {
  const newer = (current: string, ...versions: readonly string[]): unknown =>
    newerThan(current, versions).map(({ version, breaking }) => [version, breaking])
  assert.deepEqual(newer('16.5.2', '16.4.0', '16.5.9', '16.5.10', '17.0.0', '18.1.0'), [['16.5.10', false], ['18.1.0', true]])
  assert.deepEqual(newer('17.12', '17.12', '19.0'), [['19.0', true]])
  // Below 1.0 the second number is the one that breaks.
  assert.deepEqual(newer('0.31.11', '0.31.12', '0.32.0'), [['0.31.12', false], ['0.32.0', true]])
  assert.deepEqual(newer('10.0.16', '9.0.20', '10.0.16', '11.0.0-preview.1'), [])
})

test('npm: nothing above the latest tag, deprecated, or out for less than a day, which pnpm refuses', async (t) => {
  const monthAgo = '2026-11-20T00:00:00.000Z'
  answering(t, {
    'https://registry.npmjs.org/@types%2fnode': {
      'dist-tags': { latest: '26.6.15', next: '27.0.0' },
      time: { '26.6.13': monthAgo, '26.6.14': monthAgo, '26.6.15': new Date(Date.now() - 60 * 60 * 1000).toISOString(), '27.0.0': monthAgo },
      versions: { '26.6.12': {}, '26.6.13': {}, '26.6.14': { deprecated: 'Broken.' }, '26.6.15': {}, '27.0.0': {} },
    },
  })
  const [answer] = await ask([{ ecosystem: 'npm', name: '@types/node', version: '26.6.12' }])
  assert.deepEqual(answer?.newer, [{ version: '26.6.13', breaking: false }])
})

test('nuget: the pages the index only points at too, and no unlisted version', async (t) => {
  const leaf = (version: string, listed = true): unknown => ({ catalogEntry: { version, listed } })
  answering(t, {
    'https://api.nuget.org/v3/registration5-gz-semver2/xunit/index.json': {
      items: [{ '@id': 'https://api.nuget.org/first', items: [leaf('2.9.3')] }, { '@id': 'https://api.nuget.org/second' }],
    },
    'https://api.nuget.org/second': { items: [leaf('2.9.4'), leaf('2.9.5', false)] },
  })
  const [answer] = await ask([{ ecosystem: 'nuget', name: 'XUnit', version: '2.9.3' }])
  assert.deepEqual(answer?.newer?.map(({ version }) => version), ['2.9.4'])
})

test('docker: every later major, not only the next one', async (t) => {
  answering(t, {
    [hub('postgres', 17)]: tags('17.11', '17.12'),
    [hub('postgres', 18)]: tags('18.0', '18.7'),
    [hub('postgres', 19)]: tags('19.0'),
    [hub('postgres', 20)]: tags(),
  })
  const [answer] = await ask([{ ecosystem: 'docker', name: 'postgres', version: '17.12' }])
  assert.deepEqual(answer?.newer, [{ version: '19.0', breaking: true }])
})

test('what npm and nuget say of a version they no longer keep up comes along', async (t) => {
  answering(t, {
    'https://registry.npmjs.org/old': { 'dist-tags': { latest: '1.0.0' }, time: {}, versions: { '1.0.0': { deprecated: 'Use new instead.' } } },
    'https://api.nuget.org/v3/registration5-gz-semver2/xunit/index.json': {
      items: [{ items: [{ catalogEntry: { version: '2.9.3', deprecation: { message: 'Only security fixes.\n\nSee the guide.', alternatePackage: { id: 'xunit.v3' } } } }] }],
    },
  })
  const answers = await ask([{ ecosystem: 'npm', name: 'old', version: '1.0.0' }, { ecosystem: 'nuget', name: 'xunit', version: '2.9.3' }])
  assert.deepEqual(answers.map(({ retired }) => retired), ['Use new instead.', 'Only security fixes. See the guide.（改用 xunit.v3）'])
})

test('one that cannot be asked about is said to be so, and the others still answer', async (t) => {
  answering(t, { 'https://registry.npmjs.org/there': { 'dist-tags': { latest: '2.0.0' }, time: { '2.0.0': '2026-11-20T00:00:00.000Z' }, versions: { '1.0.0': {}, '2.0.0': {} } } })
  const answers = await ask([{ ecosystem: 'npm', name: 'gone', version: '1.0.0' }, { ecosystem: 'npm', name: 'there', version: '1.0.0' }])
  assert.match(answers[0]?.error ?? '', /404/)
  assert.deepEqual(answers[1]?.newer?.map(({ version }) => version), ['2.0.0'])
})

test('the version in use not being on the registry is an error, not "up to date"', async (t) => {
  answering(t, { 'https://registry.npmjs.org/there': { 'dist-tags': { latest: '2.0.0' }, time: {}, versions: { '2.0.0': {} } } })
  const [answer] = await ask([{ ecosystem: 'npm', name: 'there', version: '3.0.0' }])
  assert.match(answer?.error ?? '', /3\.0\.0/)
})

test('the report says how many were asked, what is newer, and never "up to date" when one failed', () => {
  const answers: readonly Answer[] = [
    {
      ecosystem: 'npm',
      name: 'next',
      version: '16.5.2',
      newer: [
        { version: '16.5.3', breaking: false },
        { version: '17.0.0', breaking: true },
      ],
    },
    { ecosystem: 'npm', name: 'hono', version: '5.0.3', newer: [] },
    { ecosystem: 'nuget', name: 'xunit', version: '2.9.3', newer: [], retired: '改用 xunit.v3' },
  ]
  const report = formatReport(answers, ['Node.js：>= 26.0.0'])
  assert.match(report, /3 個.*npm 2.*nuget 1/)
  assert.match(report, /npm next：16\.5\.2 → 16\.5\.3、17\.0\.0（可能不相容）/)
  assert.match(report, /nuget xunit 2\.9\.3：改用 xunit\.v3/)
  assert.match(report, /Node\.js：>= 26\.0\.0/)
  assert.doesNotMatch(report, /hono|都是最新/)

  assert.match(formatReport([{ ecosystem: 'npm', name: 'hono', version: '5.0.3', newer: [] }], []), /都是最新/)
  const failed = formatReport([{ ecosystem: 'npm', name: 'hono', version: '5.0.3', error: '回 503' }], [])
  assert.match(failed, /npm hono：回 503/)
  assert.doesNotMatch(failed, /都是最新/)
})

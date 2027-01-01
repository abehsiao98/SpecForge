import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { filesUnder, sourcesOf, STACKS } from '../skills/new-project/scripts/new-project.ts'
import { loadShared, loadStacks } from '../stacks/registry.ts'
import { formatReport, overridesOf, pinned, readDotnet, readPnpm, toolsOf } from '../.claude/skills/upgrade-stacks/scripts/upgrade-inventory.ts'

const modules = await loadShared(STACKS)
const stacks = await loadStacks(STACKS, modules)

test('every version stacks/ writes is asked about, also of what only /build-product installs', () => {
  const pins = pinned(modules, stacks)
  const names = pins.map(({ ecosystem, name }) => `${ecosystem} ${name}`)
  for (const name of ['npm tailwindcss', 'npm @hey-api/openapi-ts', 'nuget xunit.v3', 'nuget dotnet-ef', 'docker postgres']) {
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

test('what pnpm and dotnet answer is read: only what is newer has a latest, only what is retired says so', () => {
  const pnpm = readPnpm(
    JSON.stringify({
      zod: { latest: '4.6.7', wanted: '4.6.7', isDeprecated: false },
      hono: { latest: '5.0.7', wanted: '5.0.3', isDeprecated: false },
      old: { latest: '1.0.0', wanted: '1.0.0', isDeprecated: true },
    }),
  )
  assert.deepEqual(pnpm, [{ name: 'zod' }, { name: 'hono', latest: '5.0.7' }, { name: 'old', retired: '不再維護' }])
  const packages = [
    { id: 'Npgsql', latestVersion: '11.0.0' },
    { id: 'xunit', deprecationReasons: ['Legacy'], alternativePackage: { id: 'xunit.v3' } },
  ]
  assert.deepEqual(readDotnet(JSON.stringify({ projects: [{ frameworks: [{ topLevelPackages: packages }] }, {}] })), [
    { name: 'Npgsql', latest: '11.0.0' },
    { name: 'xunit', retired: 'Legacy（改用 xunit.v3）' },
  ])
})

test('the report says how many were asked, what is newer, and what may not be compatible', () => {
  const pins = [
    { ecosystem: 'npm', name: 'next', version: '16.5.2' },
    { ecosystem: 'npm', name: 'drizzle-kit', version: '0.31.11' },
    { ecosystem: 'nuget', name: 'xunit', version: '2.9.3' },
    { ecosystem: 'docker', name: 'postgres', version: '17.12' },
  ]
  const report = formatReport(pins, [{ name: 'next', latest: '16.5.3' }, { name: 'drizzle-kit', latest: '0.32.0' }, { name: 'XUnit', retired: '改用 xunit.v3' }], ['Node.js：>= 26.0.0'])
  assert.match(report, /3 個.*npm 2.*nuget 1/)
  assert.match(report, /next：16\.5\.2 → 16\.5\.3$/m)
  // Below 1.0 the second number is the one that breaks.
  assert.match(report, /drizzle-kit：0\.31\.11 → 0\.32\.0（可能不相容）/)
  assert.match(report, /XUnit 2\.9\.3：改用 xunit\.v3/)
  assert.match(report, /postgres：17\.12/)
  assert.match(report, /Node\.js：>= 26\.0\.0/)
  assert.doesNotMatch(report, /都是最新/)
  assert.match(formatReport(pins, [], []), /都是最新/)
  const overrides = overridesOf(modules, stacks)
  assert.ok(overrides.some((line) => line.includes('esbuild')) && overrides.some((line) => line.includes('semver')))
  assert.ok(overrides.every((line) => formatReport(pins, [], [], overrides).includes(`- ${line}`)))
})

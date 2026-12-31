import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  assemble,
  create,
  deriveNames,
  filesUnder,
  fill,
  passedIn,
  STACKS,
  unpinned,
} from '../skills/new-project/scripts/new-project.ts'
import { loadShared, loadStacks, type Stack } from '../stacks/registry.ts'
import { docker, hubTags } from '../stacks/shared/database/docker.ts'
import { npm } from '../stacks/shared/project/npm.ts'
import { nuget } from '../stacks/core/dotnet/nuget.ts'

const NEW_PROJECT = join(import.meta.dirname, '..', 'skills', 'new-project', 'scripts', 'new-project.ts')

test('names derive from the title', () => {
  assert.deepEqual(deriveNames('  My Shop 2 '), {
    title: 'My Shop 2',
    description: 'My Shop 2 Platform',
    name: 'my-shop-2',
    namespace: 'MyShop2',
    dbName: 'my_shop_2_dev',
  })
})

test('a title with no English name needs --name, which must be kebab-case', () => {
  assert.throws(() => deriveNames('我的商店'), /--name/)
  assert.equal(deriveNames('我的商店', 'my-shop').namespace, 'MyShop')
  assert.throws(() => deriveNames('我的商店', 'My_Shop'), /不合格/)
  assert.throws(() => deriveNames('a "quoted" title'), /不可含/)
})

test("the project cannot take the name of an end's package", () => {
  assert.throws(() => deriveNames('Web', undefined, ['core', 'web']), /--name/)
  assert.throws(() => deriveNames('Shop', 'core', ['core', 'web']), /不可是/)
})

test('names refuses what any stack reserves, chosen or not', () => {
  const result = spawnSync(process.execPath, [NEW_PROJECT, 'names', 'Program'], { encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /program/)
})

test("npm: ranges reads the catalog's ranges past comments and leaves exact versions out", () => {
  const text = [
    'packages:',
    '  - "apps/*"',
    'savePrefix: ""',
    'catalog: # shared toolchain',
    '  # why',
    '  typescript: ~6.0.0',
    '# a comment at column 0 does not end the catalog',
    '  "@types/node": ^26.0.0 # node 26',
    '  pg: 8.16.3',
    'allowBuilds:',
    '  esbuild: false',
    '',
  ].join('\r\n')
  assert.deepEqual(npm.ranges('pnpm-workspace.yaml', text), [
    ['typescript', '~6.0.0'],
    ['@types/node', '^26.0.0'],
  ])
})

test('npm: ranges flags a real range in package.json but not a catalog: or workspace: reference', () => {
  const text = '{ "dependencies": { "a": "catalog:", "b": "workspace:*", "c": "^1.0.0" }, "peerDependencies": { "d": ">=9" } }'
  assert.deepEqual(npm.ranges('package.json', text), [['c', '^1.0.0']])
})

test('npm: the loose reading finds ranges the catalog rewrite does not', () => {
  const workspace = [
    'catalog: # shared',
    '    zod: ^4.0.0',
    '# web',
    "  '@types/node': 26.1.0",
    '  next: ^16.0.0',
    'catalogs:',
    '  legacy:',
    '    react: ^18.0.0',
    'allowBuilds:',
    '  esbuild: false',
    '',
  ].join('\r\n')
  assert.deepEqual(npm.ranges('pnpm-workspace.yaml', workspace), [
    ['zod', '^4.0.0'],
    ['next', '^16.0.0'],
    ['react', '^18.0.0'],
  ])
  assert.deepEqual(npm.ranges('pnpm-workspace.yaml', 'catalog: { zod: ^4.0.0 }\n'), [['catalog', '{ zod: ^4.0.0 }']])
})

test("NuGet: ranges finds the props' floating versions, leaves exact ones out; project files hold none", () => {
  const props = [
    '<Project>',
    '  <ItemGroup>',
    '    <PackageVersion Include="Microsoft.EntityFrameworkCore" Version="10.*" />',
    '    <PackageVersion Include="xunit" Version="2.9.3" />',
    '    <PackageVersion Include="NSwag.MSBuild" Version="*" />',
    '  </ItemGroup>',
    '</Project>',
  ].join('\n')
  assert.deepEqual(nuget.ranges('Directory.Packages.props', props), [
    ['Microsoft.EntityFrameworkCore', '10.*'],
    ['NSwag.MSBuild', '*'],
  ])
  const exact = props.replace('"10.*"', '"10.0.16"').replace('Version="*"', 'Version="14.8.0"')
  assert.deepEqual(nuget.ranges('Directory.Packages.props', exact), [])
  assert.deepEqual(nuget.ranges('Tests/Tests.csproj', '<PackageReference Include="xunit" />'), [])
})

test('NuGet: the loose reading finds ranges the rewrite does not', () => {
  const csproj = [
    '<PackageReference Include="xunit" Version="2.9.3" />',
    '<PackageReference Include="NSwag.MSBuild" PrivateAssets="all" Version="*" />',
    "<PackageVersion Include='Reqnroll' Version='3.*' />",
    '<PackageReference Include="Npgsql">',
    '  <Version>10.*</Version>',
    '</PackageReference>',
    '<PackageReference Include="Npgsql" VersionOverride="10.*" />',
  ].join('\n')
  assert.deepEqual(nuget.ranges('a.csproj', csproj), [
    ['NSwag.MSBuild', '*'],
    ['Reqnroll', '3.*'],
    ['Npgsql', '10.*'],
    ['Npgsql', '10.*'],
  ])
})

test('NuGet: ranges reads the local tool manifest as JSON, finding what a flat regex would miss', () => {
  const manifest = [
    '{',
    '  "version": 1,',
    '  "isRoot": true,',
    '  "tools": {',
    '    "dotnet-ef": {',
    '      "version": "10.*",',
    '      "commands": ["dotnet-ef"]',
    '    }',
    '  }',
    '}',
  ].join('\n')
  assert.ok(nuget.holds('/p/.config/dotnet-tools.json'))
  assert.deepEqual(nuget.ranges('.config/dotnet-tools.json', manifest), [['dotnet-ef', '10.*']])
  assert.deepEqual(nuget.ranges('.config/dotnet-tools.json', manifest.replace('"10.*"', '"10.0.16"')), [])
  // Parsing the JSON catches a nested shape and an empty version a flat regex would miss.
  const nested = '{"tools": {"dotnet-ef": {"extra": {}, "version": "10.*"}, "other": {"commands": []}}}'
  assert.deepEqual(nuget.ranges('.config/dotnet-tools.json', nested), [['dotnet-ef', '10.*'], ['other', '']])
})

test('Docker: ranges flags any tag that is not a major.minor; a pinned major.minor is clean', () => {
  const compose = 'services:\n  db:\n    image: postgres:17\n\n  cache:\n    image: redis\n'
  assert.ok(docker.holds('/p/compose.yaml'))
  assert.ok(!docker.holds('/p/docker-compose.yml'))
  assert.deepEqual(docker.ranges('compose.yaml', compose), [
    ['postgres', '17'],
    ['redis', 'latest'],
  ])
  assert.deepEqual(docker.ranges('compose.yaml', compose.replace('postgres:17', 'postgres:17.12')), [['redis', 'latest']])
  // A comment or quotes do not hide the tag from the loose reading.
  assert.deepEqual(docker.ranges('compose.yaml', '    image: postgres:16  # old\n    image: "redis:7"\n'), [
    ['postgres', '16'],
    ['redis', '7'],
  ])
})

test("hubTags pages through Docker Hub and keeps only that major's major.minor tags", async () => {
  const calls: string[] = []
  const original = globalThis.fetch
  globalThis.fetch = (async (url: string | URL): Promise<Response> => {
    calls.push(String(url))
    const page =
      calls.length === 1
        ? { next: 'https://hub.docker.com/PAGE2', results: [{ name: '17.12' }, { name: '17.12-alpine' }, { name: '17' }] }
        : { next: null, results: [{ name: '17.9' }, { name: '18.0' }] }
    return { ok: true, json: async () => page } as Response
  }) as typeof fetch
  try {
    assert.deepEqual(await hubTags('postgres', 17), ['17.12', '17.9'])
    assert.match(calls[0] ?? '', /namespaces\/library\/repositories\/postgres\/tags.*name=17\./)
    assert.equal(calls[1], 'https://hub.docker.com/PAGE2')
  } finally {
    globalThis.fetch = original
  }
})

test('a placeholder alone on its line indents each line of its value; an empty value removes the line', () => {
  const text = 'catalog:\n  zod: ^4.0.0\n  {{CATALOG}}\nallowBuilds:\n  {{ALLOW_BUILDS}}\ncheck:\n    {{CHECK}}\nname: {{NAME}}\n'
  const values = { CATALOG: 'hono: ^5.0.0\n# why\npg: ^8.0.0', ALLOW_BUILDS: '', CHECK: 'a\nb', NAME: 'shop' }
  assert.equal(
    fill(text, values),
    'catalog:\n  zod: ^4.0.0\n  hono: ^5.0.0\n  # why\n  pg: ^8.0.0\nallowBuilds:\ncheck:\n    a\n    b\nname: shop\n',
  )
})

test('unpinned reports any dependency still written as a range, and nothing when all are exact', () => {
  const ranged = { path: 'pnpm-workspace.yaml', text: 'catalog:\n  hono: 5.0.3\n  pg: ^8.0.0\n' }
  assert.deepEqual(unpinned([ranged], [npm], ''), ['pnpm-workspace.yaml：pg ^8.0.0'])
  const exact = { path: 'pnpm-workspace.yaml', text: 'catalog:\n  hono: 5.0.3\n  pg: 8.23.1\n' }
  assert.deepEqual(unpinned([exact], [npm], ''), [])
})

test('every check that counts reads its own sample summary', async () => {
  const shared = await loadShared(STACKS)
  for (const stack of await loadStacks(STACKS, shared)) {
    for (const { run, count } of stack.verify) {
      if (count !== undefined) assert.ok(passedIn(`\x1b[32m${count.sample}\x1b[0m`, count.pattern) > 0, `${stack.id}: ${run}`)
    }
  }
})

test("a project gets its norms, protected paths, checks, root files and every stack's catalog entries", async () => {
  const shared = await loadShared(STACKS)
  const all = await loadStacks(STACKS, shared)
  assert.deepEqual(all.map((s) => `${s.end}/${s.id}`), ['core/dotnet', 'core/hono', 'web/nextjs'])
  const build = (core: string) =>
    assemble(shared, all.filter((s) => s.end !== 'core' || s.id === core), [npm, docker, nuget], deriveNames('My Shop'), '/p')
  const dotnetProject = build('dotnet')
  const dotnet = dotnetProject.outputs
  const honoProject = build('hono')
  const outputs = honoProject.outputs
  assert.ok(dotnetProject.verbatim.some((c) => c.to.replaceAll('\\', '/') === '/p/global.json'))
  // Its versions are pinned, so it is no plain copy.
  assert.ok(dotnet.some((o) => o.path.replaceAll('\\', '/') === '/p/.config/dotnet-tools.json'))
  for (const { path, text: body } of [...dotnet, ...outputs]) assert.doesNotMatch(body, /\{\{[A-Z]/, path)
  // A language's norms and settings reach only the projects written in it; its norms keep their own paths.
  const csharp = dotnet.find((o) => o.path.replaceAll('\\', '/') === '/p/.claude/rules/csharp.md')
  assert.match(csharp?.text ?? '', /^---\npaths:\n {2}- "\*\*\/\*\.cs"\n---\n\n# /)
  const copied = (project: typeof honoProject, path: string): boolean => project.verbatim.some((c) => c.to.replaceAll('\\', '/') === path)
  assert.ok(copied(dotnetProject, '/p/.editorconfig'))
  assert.ok(!copied(honoProject, '/p/.editorconfig'))
  assert.ok(!outputs.some((o) => o.path.replaceAll('\\', '/') === '/p/.claude/rules/csharp.md'))
  // The contract's code is TypeScript, so every project gets the TypeScript module.
  assert.ok(copied(dotnetProject, '/p/biome.json') && copied(honoProject, '/p/biome.json'))

  const text = (path: string): string => {
    const found = outputs.find((o) => o.path.replaceAll('\\', '/') === `/p/${path}`)
    assert.ok(found, path)
    return found.text
  }

  const ask = (JSON.parse(text('.claude/settings.json')) as { permissions: { ask: string[] } }).permissions.ask
  assert.ok(ask.includes('Edit(/specs/baseline/**)'))
  assert.ok(ask.includes('Edit(/services/core/src/app.ts)'))
  assert.ok(ask.includes('Edit(/apps/web/next.config.ts)'))
  assert.ok(ask.includes('Edit(/**/eslint.config.*)'))
  assert.ok(ask.includes('Edit(/**/eslint-suppressions.json)'))
  assert.ok(ask.includes('Bash(*--suppress-all*)'))
  assert.ok(ask.includes('Bash(*--suppressions-location*)'))
  assert.ok(ask.includes('PowerShell(*--generate-ignore-file*)'))
  assert.ok(!ask.some((rule) => rule.includes('Program.cs')))
  assert.ok(ask.includes('Edit(/**/package.json)'))
  assert.ok(ask.includes('Bash(pnpm* add *)'))
  assert.ok(ask.includes('PowerShell(pnpm* add *)'))
  assert.ok(ask.includes('Bash(npx *shadcn*)'))
  assert.ok(!ask.some((rule) => rule.includes('(dotnet')))
  const dotnetSettings = dotnet.find((o) => o.path.replaceAll('\\', '/') === '/p/.claude/settings.json')?.text ?? ''
  assert.ok(dotnetSettings.includes('"Edit(/**/.editorconfig)"'))
  assert.ok(dotnetSettings.includes('"Edit(/global.json)"'))
  assert.ok(dotnetSettings.includes('"Edit(/services/core/Api/Program.cs)"'))
  assert.ok(dotnetSettings.includes('"Edit(/services/core/**/Infrastructure/Data/Migrations/**)"'))
  assert.ok(dotnetSettings.includes('"Bash(dotnet add *package *)"'))
  assert.ok(dotnetSettings.includes('"PowerShell(dotnet add *package *)"'))
  assert.ok(dotnetSettings.includes('"Bash(dotnet tool install*)"'))
  assert.ok(dotnetSettings.includes('"Edit(/.config/dotnet-tools.json)"'))
  assert.ok(ask.includes('Edit(/compose.yaml)'))
  const dotnetJustfile = dotnet.find((o) => o.path.replaceAll('\\', '/') === '/p/justfile')?.text ?? ''
  assert.match(dotnetJustfile, /\nmigration name:\n {4}dotnet ef migrations add \{\{name\}\} --project services\/core\/Api /)
  // The shared modules' audit, then the stack's; each line may fail without stopping the next.
  assert.match(dotnetJustfile, /\naudit:\n {4}-pnpm audit\n {4}-dotnet package list --project services\/core --vulnerable --include-transitive\n/)
  // The project's names are filled into the core's test server too.
  assert.match(
    dotnetJustfile,
    /\ncore-for-tests \$ASPNETCORE_ENVIRONMENT='Development' [^\n]*\$ConnectionStrings__DefaultConnection='Host=localhost;Port=5433;Database=my_shop_dev;[^']*' [^\n]*: db-test\n {4}dotnet run --project services\/core\/Api --no-launch-profile\n/,
  )
  const dotnetWorkspace = dotnet.find((o) => o.path.replaceAll('\\', '/') === '/p/pnpm-workspace.yaml')?.text ?? ''
  // The shared modules' catalog entries reach the dotnet project too, pinned to an exact version (a
  // digit, not ^/~).
  assert.match(dotnetWorkspace, /\n {2}pg: \d/)

  assert.match(text('.claude/rules/core/hono-api.md'), /^---\npaths:\n {2}- "services\/core\/\*\*"\n---\n\n# /)
  assert.match(text('.claude/rules/web/nextjs-web.md'), /^---\npaths:\n {2}- "apps\/web\/\*\*"\n/)
  assert.match(text('.claude/rules/security.md'), /^---\npaths:\n/)
  // A norm's placeholders are filled in, as any other file's are.
  assert.match(text('.claude/rules/typescript.md'), /`@my-shop\/contracts\/zod`/)

  assert.match(text('justfile'), /\ncheck:\n {4}just lint-contracts\n {4}just generate\n {4}pnpm -C packages\/shared lint\n {4}pnpm -C packages\/shared typecheck\n {4}pnpm --filter core lint\n/)
  assert.match(text('justfile'), /\naudit:\n {4}-pnpm audit\n$/)
  assert.match(text('justfile'), /\n\[parallel\]\n\[private\]\nservers: dev-core dev-web\n/)
  assert.match(text('justfile'), /\ndev-core:\n {4}pnpm --filter core dev\n\n# .*\ndev-web:\n {4}pnpm --filter web dev\n/)
  assert.match(
    text('justfile'),
    /\nmigration name:\n {4}pnpm --filter core exec drizzle-kit generate --name \{\{name\}\}\n {4}node tools\/migration-report\.ts\n/,
  )
  assert.match(text('justfile'), /\nmigration-report since='HEAD':\n {4}node tools\/migration-report\.ts \{\{since\}\}\n/)
  // The report reads the core's migrations from here; a pattern goes as its source and flags.
  const [migrations] = JSON.parse(text('tools/migrations.json')) as { slot: string; files: string[]; risks: { source: string; flags: string }[] }[]
  assert.equal(migrations?.slot, 'services/core')
  assert.deepEqual(migrations?.files, ['drizzle/*.sql'])
  assert.ok(migrations?.risks.some((risk) => risk.source === '\\bDROP TABLE\\b' && risk.flags === 'i'))
  assert.ok(ask.includes('Edit(/tools/**)'))
  assert.ok(ask.includes('Edit(/services/core/drizzle/**)'))
  assert.match(
    text('justfile'),
    /\n\[private\]\ncore-for-tests \$NODE_ENV='development' \$PORT='5100' \$DATABASE_URL='postgres:\/\/postgres:dev-only-postgres-password@localhost:5433\/my_shop_dev' \$CORS_ORIGIN='http:\/\/localhost:3100': db-test\n {4}pnpm --filter core start\n/,
  )
  assert.match(text('compose.yaml'), /^name: my-shop\n[^]*\n {4}POSTGRES_DB: my_shop_dev\n/)
  assert.match(text('compose.yaml'), /\n {2}db-test:\n {4}<<: \*postgres\n {4}ports:\n {6}- "127\.0\.0\.1:5433:5432"\n/)
  assert.ok(ask.includes('Edit(/apps/web/lib/api.ts)'))
  assert.ok(ask.includes('Edit(/apps/web/e2e/hooks.ts)'))
  assert.ok(ask.includes('Edit(/apps/web/e2e/teardown.ts)'))
  assert.ok(ask.includes('Edit(/apps/web/app/backend-status/**)'))
  assert.ok(ask.includes('Edit(/.redocly.lint-ignore.yaml)'))
  assert.match(text('apps/web/e2e/hooks.ts'), /\n {2}database: 'my_shop_dev',\n/)
  const workspace = text('pnpm-workspace.yaml')
  assert.match(workspace, /\n {2}hono: \d/)
  // pg is in the database module's fill, once: the web tests need it whatever the core.
  assert.equal(workspace.match(/\n {2}pg: /g)?.length, 1)
  assert.match(workspace, /\n {2}next: \d/)
  assert.match(workspace, /\n {2}sharp: true\n/)
  assert.match(text('specs/truth/techstack.md'), /cucumber-js/)
  // The fixed design conventions (G) are static in the shared template, so they reach every project.
  assert.match(text('specs/truth/techstack.md'), /### 設計慣例[^]*業務時區[^]*Asia\/Taipei/)
  // The modules' toolchain rows follow the template's, and the stacks' follow them.
  assert.match(text('specs/truth/techstack.md'), /\n\| Monorepo \|[^\n]*\n\| 契約 codegen（TS） \|[^\n]*\n\| 共用套件 \|[^\n]*\n\| TypeScript \|[^\n]*\n\n/)
  const dotnetTechstack = dotnet.find((o) => o.path.replaceAll('\\', '/') === '/p/specs/truth/techstack.md')?.text ?? ''
  assert.match(dotnetTechstack, /\n\| TypeScript \|[^\n]*\n\| 契約 codegen（後端） \|/)
  // The business's time zone reaches the core's and the web's settings too.
  assert.match(text('services/core/src/config.ts'), /BUSINESS_TIME_ZONE = 'Asia\/Taipei'/)
  assert.match(text('apps/web/lib/config.ts'), /BUSINESS_TIME_ZONE = 'Asia\/Taipei'/)
  const appSettings = dotnet.find((o) => o.path.replaceAll('\\', '/').endsWith('/Infrastructure/Settings/AppSettings.cs'))
  assert.match(appSettings?.text ?? '', /BusinessTimeZone = "Asia\/Taipei"/)
  assert.ok(ask.includes('Edit(/apps/web/lib/config.ts)'))
  assert.ok(ask.includes('Edit(/services/core/src/infrastructure/time/**)'))
  assert.ok(dotnetSettings.includes('"Edit(/services/core/Api/BannedSymbols.txt)"'))
})

test('the web tests, the core they start and the test database agree, apart from the dev database', async () => {
  const shared = await loadShared(STACKS)
  const all = await loadStacks(STACKS, shared)
  for (const core of ['dotnet', 'hono']) {
    const chosen = all.filter((s) => s.end !== 'core' || s.id === core)
    const { outputs, verbatim } = assemble(shared, chosen, [npm, docker, nuget], deriveNames('My Shop'), '/p')
    // A file with no names to fill is copied as it is.
    const text = (path: string): string =>
      [...outputs.map((o) => ({ at: o.path, text: o.text })), ...verbatim.map((c) => ({ at: c.to, text: c.text }))].find(
        (f) => f.at.replaceAll('\\', '/') === `/p/${path}`,
      )?.text ?? ''
    const compose = text('compose.yaml')
    const hostPort = (service: string): string =>
      compose.match(new RegExp(`\\n {2}${service}:\\n[^]*?- "127\\.0\\.0\\.1:(\\d+):5432"`))?.[1] ?? ''
    const [devPort, testPort] = [hostPort('db'), hostPort('db-test')]
    assert.ok(devPort !== '' && testPort !== '' && devPort !== testPort, `${core}: ${devPort} ${testPort}`)
    // The reset before each scenario empties every table: it must reach the test database alone.
    const hooks = text('apps/web/e2e/hooks.ts')
    assert.match(hooks, new RegExp(`\\n {2}port: ${testPort},\\n`), core)
    assert.match(hooks, /\n {2}database: 'my_shop_dev',\n/, core)
    const playwright = text('apps/web/playwright.config.ts')
    const coreUrl = playwright.match(/\nconst CORE = '(http:\/\/localhost:(\d+))'\n/)
    const webUrl = playwright.match(/\nconst WEB = '(http:\/\/localhost:(\d+))'\n/)
    assert.ok(coreUrl && webUrl, core)
    assert.ok(playwright.includes(`next dev --port ${webUrl[2]}'`), core)
    assert.ok(text('apps/web/e2e/fixtures.ts').includes(`baseUrl: '${coreUrl[1]}'`), core)
    const justfile = text('justfile')
    const recipe = justfile.match(/\ncore-for-tests ([^\n]*): db-test\n/)?.[1] ?? ''
    for (const part of [testPort, 'my_shop_dev', coreUrl[2], webUrl[1]]) assert.ok(recipe.includes(part), `${core}: ${part}`)
    assert.ok(!recipe.includes(devPort), core)
    // Every project's test database takes the same port, so the tests remove it when they end.
    assert.ok(playwright.includes("globalTeardown: './e2e/teardown.ts'"), core)
    const stop = text('apps/web/e2e/teardown.ts').match(/execSync\('just ([\w-]+)'/)?.[1] ?? ''
    assert.match(justfile, new RegExp(`\\n${stop}:\\n {4}docker compose rm --stop --force db-test\\n`), core)
  }
})

test('create neither overwrites a file nor writes into an existing slot', () => {
  const root = mkdtempSync(join(tmpdir(), 'new-project-create-'))
  try {
    writeFileSync(join(root, 'package.json'), '{}')
    mkdirSync(join(root, 'services', 'core'), { recursive: true })
    const result = spawnSync(process.execPath, [NEW_PROJECT, 'create', 'My Shop', '--core', 'hono', '--dir', root], { encoding: 'utf8' })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /已存在/)
    assert.match(result.stderr, /package\.json/)
    assert.match(result.stderr, /services[\\/]core/)
    assert.equal(existsSync(join(root, 'pnpm-workspace.yaml')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('the output a skeleton declares is not copied', () => {
  const root = mkdtempSync(join(tmpdir(), 'new-project-files-'))
  try {
    const paths = [
      'Tests/Smoke/Health.feature',
      'Tests/Smoke/Health.feature.cs',
      'OBJ/x.json',
      'Program.cs',
      'Generated/Contracts.g.cs',
      'Features/Generated/Kept.cs',
    ]
    for (const path of paths) {
      mkdirSync(dirname(join(root, path)), { recursive: true })
      writeFileSync(join(root, path), '')
    }
    assert.deepEqual([...filesUnder(root, ['bin', 'obj', '/Generated', '*.feature.cs'])].sort(), [
      'Features/Generated/Kept.cs',
      'Program.cs',
      'Tests/Smoke/Health.feature',
    ])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

// Everything is written for real; only what needs the tools and the network is left out.
const modules = (await loadShared(STACKS)).map((m) => ({ ...m, tools: [], install: [], verify: [] }))
const stacks: readonly Stack[] = (await loadStacks(STACKS, modules)).map((s) => ({ ...s, tools: [], install: [], verify: [] }))

// Runs create in one directory, and says what it printed.
const creatingIn = (t: TestContext, dir: string) => {
  const printed: string[] = []
  t.mock.method(process, 'exit', () => { throw new Error('exit') })
  for (const stream of ['log', 'error'] as const) t.mock.method(console, stream, (text: string) => { printed.push(text) })
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return {
    printed,
    there: (...path: readonly string[]): boolean => existsSync(join(dir, ...path)),
    run: (from: readonly Stack[], title: string, core: string): void => create(modules, from, title, new Map([['core', core], ['dir', dir]])),
  }
}
const newDir = (): string => mkdtempSync(join(tmpdir(), 'new-project-'))
const TECHSTACK = ['specs', 'truth', 'techstack.md']

test('a run that failed does not pass for a project, and the next one starts over, whatever is chosen', (t) => {
  const dir = newDir()
  const { there, run } = creatingIn(t, dir)
  const failing = stacks.map((s) => ({ ...s, verify: [{ run: 'node --eval "process.exit(1)"' }] }))
  writeFileSync(join(dir, 'notes.txt'), 'mine')
  assert.throws(() => run(failing, 'My Shop', 'hono'), /exit/)
  assert.ok(there('services', 'core', 'drizzle.config.ts'))
  assert.ok(!there(...TECHSTACK))

  run(stacks, 'Other Shop', 'dotnet')
  assert.ok(there(...TECHSTACK))
  assert.ok(there('services', 'core', 'Core.slnx'))
  assert.ok(!there('services', 'core', 'drizzle.config.ts'))
  assert.ok(there('notes.txt'))
  // Nothing of new-project's own is left, and a finished project is never touched again.
  assert.deepEqual(readdirSync(dir).filter((name) => name.includes('unfinished')), [])
  assert.throws(() => run(stacks, 'Other Shop', 'dotnet'), /exit/)
  assert.ok(there(...TECHSTACK))
})

test("a directory inside someone else's repository is refused, by probe as well, before anything is written", (t) => {
  const outer = newDir()
  const dir = join(outer, 'shop')
  const { printed, run } = creatingIn(t, dir)
  t.after(() => rmSync(outer, { recursive: true, force: true }))
  spawnSync('git', ['init', '--quiet', outer])
  assert.throws(() => run(stacks, 'My Shop', 'hono'), /exit/)
  assert.match(printed.join('\n'), /^✘ .*shop 在別的 git repo 裡：/m)
  assert.deepEqual(readdirSync(outer), ['.git'])

  mkdirSync(dir)
  const { status, stdout, stderr } = spawnSync(process.execPath, [NEW_PROJECT, 'probe'], { cwd: dir, encoding: 'utf8' })
  assert.equal(status, 1)
  assert.equal(stdout, '')
  assert.match(stderr, /shop 在別的 git repo 裡：/)
})

test('a directory that already has a repository of its own is used, and committing is left to the user', (t) => {
  const dir = newDir()
  const { printed, there, run } = creatingIn(t, dir)
  spawnSync('git', ['init', '--quiet', dir])
  run(stacks, 'My Shop', 'hono')
  assert.ok(there(...TECHSTACK))
  assert.match(printed.join('\n'), /^✔ .*自己的 git repo，未自動 commit$/m)
})

test('a project that could not be committed is finished all the same, and says how to commit', (t) => {
  const dir = newDir()
  const { printed, there, run } = creatingIn(t, dir)
  // git add refuses a repository inside that has no commit of its own.
  spawnSync('git', ['init', '--quiet', join(dir, 'other')])
  run(stacks, 'My Shop', 'hono')
  assert.ok(there(...TECHSTACK))
  assert.match(printed.join('\n'), /^✔ 專案：My Shop/m)
  assert.match(printed.join('\n'), /^⚠ .*git add -A[\s\S]*git commit -m/m)
})

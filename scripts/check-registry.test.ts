import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { cp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { validateStacks } from './check-registry.ts'

const STACKS = join(import.meta.dirname, '..', 'stacks')

// Runs the checks on a copy of the real stacks/ tree after `change` edits it.
const run = async (change: (root: string) => void): Promise<string[]> => {
  const root = mkdtempSync(join(tmpdir(), 'check-registry-'))
  try {
    await cp(STACKS, root, { recursive: true, filter: (src) => !/[\\/](obj|bin|node_modules)$/.test(src) })
    change(root)
    return await validateStacks(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

const write = (path: string, text: string): void => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}

// Versions change with every upgrade, so a test finds them by pattern.
const replace = (path: string, from: string | RegExp, to: string): void => {
  const text = readFileSync(path, 'utf8')
  const changed = text.replace(from, to)
  assert.notEqual(changed, text, `${path} has no ${from}`)
  writeFileSync(path, changed)
}

// One at a time they take a minute and a half: every one copies stacks/.
describe('check-registry.ts', { concurrency: 8 }, () => {
  test('the real stacks pass', async () => {
    assert.deepEqual(await validateStacks(STACKS), [])
  })

  test('features live only in the baseline, which every end has', async () => {
    const problems = await run((root) => {
      write(join(root, 'core', 'hono', 'files', 'tests', 'smoke', 'extra.feature'), 'Feature: x\n')
      rmSync(join(root, 'baseline', 'files', 'web'), { recursive: true })
    })
    assert.deepEqual(problems, [
      'baseline: no features for the web end (files/web/)',
      'core/hono: tests/smoke/extra.feature is a feature; they live in baseline/',
    ])
  })

  test('npm versions live only in the CATALOG fills, each name once', async () => {
    const problems = await run((root) => {
      const manifest = join(root, 'web', 'nextjs', 'files', 'package.json')
      replace(manifest, '"next": "catalog:"', '"next": "^16.0.0"')
      replace(manifest, '"zustand": "catalog:"', '"zustand": "catalog:",\n    "left-pad": "catalog:"')
      // A module's package cannot use what only one stack lists.
      const contracts = join(root, 'contract', 'files', 'package.json')
      replace(contracts, '"zod": "catalog:"', '"zod": "catalog:",\n    "hono": "catalog:"')
      replace(join(root, 'database', 'module.ts'), 'CATALOG: `', 'CATALOG: `zod: 1.0.0\n')
      replace(join(root, 'core', 'hono', 'stack.ts'), 'CATALOG: `', 'CATALOG: `zod: 1.0.0\nzustand: 1.0.0\n')
    })
    assert.deepEqual(problems, [
      'contract: package.json: hono is in no CATALOG fill that comes with this file',
      'web/nextjs: package.json: next is "^16.0.0"; write "catalog:" and put the version in a CATALOG fill',
      'web/nextjs: package.json: left-pad is in no CATALOG fill that comes with this file',
      'contract and database both list zod',
      "core/hono: zod is in a module's CATALOG fill already",
      'core/hono and web/nextjs both list zustand; move it to the module it belongs to',
    ])
  })

  test('every version is written exact; a range anywhere is caught', async () => {
    const problems = await run((root) => {
      replace(join(root, 'database', 'module.ts'), /\bpg: [\d.]+/, 'pg: ^8.0.0')
      replace(join(root, 'core', 'hono', 'stack.ts'), /\bhono: [\d.]+/, 'hono: ^5.0.0')
      replace(join(root, 'core', 'dotnet', 'files', 'Directory.Packages.props'), /Include="xunit.v3" Version="[\d.]+"/, 'Include="xunit" Version="2.*"')
      replace(join(root, 'database', 'files', 'compose.yaml'), /image: postgres:[\d.]+/, 'image: postgres:17')
    })
    const note = 'write an exact version (ranges change only through the upgrade-stacks skill)'
    assert.deepEqual([...problems].sort(), [
      `core/dotnet: Directory.Packages.props: xunit is "2.*"; ${note}`,
      `core/hono: CATALOG fill: hono is "^5.0.0"; ${note}`,
      `database: CATALOG fill: pg is "^8.0.0"; ${note}`,
      `database: compose.yaml: postgres is "17"; ${note}`,
    ].sort())
  })

  test('a core stack makes migrations, named by {{name}}', async () => {
    await assert.rejects(
      run((root) => replace(join(root, 'core', 'hono', 'stack.ts'), " --name {{name}}'", "'")),
      /stacks\/core\/hono\/stack\.ts 的欄位缺少或寫錯：migration/,
    )
  })

  test('a core stack says how the web tests start it, in values just can quote', async () => {
    await assert.rejects(
      run((root) => replace(join(root, 'core', 'hono', 'stack.ts'), '  testServer: {', '  testServers: {')),
      /stacks\/core\/hono\/stack\.ts 的欄位缺少或寫錯：testServer/,
    )
    await assert.rejects(
      run((root) => replace(join(root, 'core', 'dotnet', 'stack.ts'), 'Username=postgres;', "Username=\\'postgres\\';")),
      /stacks\/core\/dotnet\/stack\.ts 的欄位缺少或寫錯：testServer/,
    )
  })

  test('a protected glob that matches no file is reported', async () => {
    const problems = await run((root) => {
      replace(join(root, 'core', 'dotnet', 'stack.ts'), "'Api/Program.cs',", "'Api/Programs.cs',")
      replace(join(root, 'core', 'dotnet', 'stack.ts'), "'/global.json',", "'/globals.json',")
      replace(join(root, 'project', 'module.ts'), "'justfile',", "'Justfile',")
    })
    assert.deepEqual(problems, [
      'project: protected Justfile matches no file',
      'core/dotnet: protected Api/Programs.cs matches no file',
      'core/dotnet: protected /globals.json matches no file',
    ])
  })

  test('no project gets two files on one path, case ignored', async () => {
    const problems = await run((root) => {
      write(join(root, 'core', 'dotnet', 'root', 'Justfile'), '')
      write(join(root, 'core', 'hono', 'root', '.claude', 'settings.json'), '{}')
    })
    assert.deepEqual(problems, [
      'core/dotnet + web/nextjs: 兩個來源都寫到 justfile',
      'core/hono + web/nextjs: 兩個來源都寫到 .claude/settings.json',
    ])
  })

  test("norms do not link to each other; only the modules' carry paths:", async () => {
    const problems = await run((root) => {
      replace(join(root, 'baseline', 'rules', 'security.md'), '---\npaths:\n', '---\nglobs:\n')
      rmSync(join(root, 'core', 'dotnet', 'rules'), { recursive: true })
      write(join(root, 'core', 'hono', 'rules', 'extra.md'), '---\npaths: x\n---\n\nSee [the norm](./hono-api.md).\n')
    })
    assert.deepEqual(problems, [
      'baseline: rules/security.md needs a paths: frontmatter',
      'core/dotnet: no norms in rules/',
      'core/hono: rules/extra.md links to another file; name it instead',
      'core/hono: rules/extra.md has frontmatter; new-project adds paths: from the slot',
    ])
  })

  test('what the checks leave in a module of this repo reaches no project', async () => {
    const problems = await run((root) => {
      for (const path of ['contract/files/generated', 'contract/files/dist', 'acceptance/files/shots']) write(join(root, path, 'package.json'), '{ "dependencies": { "left-pad": "1.0.0" } }')
    })
    assert.deepEqual(problems, [])
  })

  test('a folder holds only what the layout has a place for', async () => {
    await assert.rejects(run((root) => write(join(root, 'core', 'hono', 'skeleton', 'a.ts'), '')), /stacks\/core\/hono\/ 不該有 skeleton/)
    await assert.rejects(run((root) => write(join(root, 'baseline', 'notes.md'), '')), /stacks\/baseline\/ 不該有 notes\.md/)
    await assert.rejects(run((root) => rmSync(join(root, 'languages', 'csharp', 'module.ts'))), /沒有 .*module\.ts/)
    await assert.rejects(run((root) => rmSync(join(root, 'database', 'module.ts'))), /stacks\/database\/ 沒有 module\.ts/)
    await assert.rejects(run((root) => write(join(root, 'mail', 'modul.ts'), '')), /stacks\/mail\/ 沒有 module\.ts/)
    assert.deepEqual(await run((root) => write(join(root, 'baseline', '.DS_Store'), '')), [])
    await assert.rejects(run((root) => write(join(root, 'project', 'root', 'a.txt'), '')), /stacks\/project\/ 沒有寫 slot/)
  })

  test('stacks and modules name languages and placeholders that exist', async () => {
    await assert.rejects(
      run((root) => replace(join(root, 'core', 'dotnet', 'stack.ts'), "languages: ['csharp']", "languages: ['cs']")),
      /stacks\/core\/dotnet\/stack\.ts 的欄位缺少或寫錯：languages/,
    )
    await assert.rejects(
      run((root) => replace(join(root, 'contract', 'module.ts'), "languages: ['typescript']", "languages: ['ts']")),
      /contract 用的語言 ts 不在 stacks\/languages\//,
    )
    await assert.rejects(
      run((root) => replace(join(root, 'database', 'module.ts'), 'CATALOG: `pg', 'CATALOGUE: `pg')),
      /database 的 fills 有沒人宣告的 placeholder CATALOGUE/,
    )
  })
})

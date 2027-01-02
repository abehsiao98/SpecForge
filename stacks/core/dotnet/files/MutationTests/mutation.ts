import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'

// Breaks the lines `just mutate` picked, one small place at a time, and runs ExamplesTest on each
// (packages/acceptance/src/mutate.ts sets the MUTATION_ values).
const required = (name: string): string => {
  const value = process.env[name]
  if (value === undefined) throw new Error(`${name} is not set: run just mutate`)
  return value
}

const TEXTS = ['string', 'stringmethod', 'regex']
const CODE = [
  'arithmetic',
  'assignment',
  'bitwise',
  'block',
  'boolean',
  'checked',
  'collectionexpression',
  'conditional',
  'equality',
  'initializer',
  'linq',
  'logical',
  'math',
  'nullcoalescing',
  'statement',
  'unary',
  'update',
]

const root = join(import.meta.dirname, '..', '..', '..')
const api = join(import.meta.dirname, '..', 'Api')
const files = JSON.parse(required('MUTATION_FILES')) as Record<string, [number, number][]>

// Stryker.NET takes the characters of a file, not its lines, and does not count a byte order mark.
const spanOf = (path: string, [first, last]: readonly [number, number]): string => {
  const lines = readFileSync(path, 'utf8').replace(/^\uFEFF/, '').split('\n')
  const start = lines.slice(0, first - 1).join('\n').length
  const end = lines.slice(0, last).join('\n').length
  return `${relative(api, path).replaceAll('\\', '/')}{${start}..${end}}`
}

const work = mkdtempSync(join(tmpdir(), 'stryker-'))
try {
  const config = join(work, 'stryker-config.json')
  writeFileSync(
    config,
    JSON.stringify({
      'stryker-config': {
        project: 'Api.csproj',
        mutate: Object.entries(files).flatMap(([path, ranges]) => ranges.map((range) => spanOf(join(root, path), range))),
        'test-runner': 'mtp',
        'coverage-analysis': 'off',
        'ignore-mutations': required('MUTATION_KIND') === 'text' ? CODE : TEXTS,
        concurrency: Number(required('MUTATION_WORKERS')),
        // The examples stop by themselves; this is for a run that cannot.
        'additional-timeout': 60_000,
        reporters: ['json'],
      },
    }),
  )
  const { status } = spawnSync('dotnet', ['stryker', '--config-file', config, '--output', work, '--skip-version-check'], {
    cwd: import.meta.dirname,
    stdio: 'inherit',
  })
  if (status === 0) copyFileSync(join(work, 'reports', 'mutation-report.json'), required('MUTATION_REPORT'))
  process.exitCode = status ?? 1
} finally {
  rmSync(work, { recursive: true, force: true })
}

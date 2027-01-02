import { join, relative } from 'node:path'
import { Stryker } from '@stryker-mutator/core'
import { z } from 'zod'

// Breaks the lines `just mutate` picked, one small place at a time, and runs its command on each
// (packages/acceptance/src/mutate.ts sets the MUTATION_ values).
const required = (name: string): string => {
  const value = process.env[name]
  if (value === undefined) throw new Error(`${name} is not set: run just mutate`)
  return value
}

const TEXTS = ['StringLiteral', 'Regex']
const CODE = [
  'ArithmeticOperator',
  'ArrayDeclaration',
  'ArrowFunction',
  'AssignmentOperator',
  'BlockStatement',
  'BooleanLiteral',
  'ConditionalExpression',
  'EqualityOperator',
  'LogicalOperator',
  'MethodExpression',
  'ObjectLiteral',
  'OptionalChaining',
  'UnaryOperator',
  'UpdateOperator',
]

const core = join(import.meta.dirname, '..')
const root = join(core, '..', '..')
const files = z
  .record(z.string(), z.array(z.tuple([z.number(), z.number()])))
  .parse(JSON.parse(required('MUTATION_FILES')))
const test = z.array(z.string()).parse(JSON.parse(required('MUTATION_TEST')))

process.chdir(core)
// Each run starts the copy of the core it is in.
process.env['ACCEPTANCE_CORE'] = 'node tests/acceptance-host.ts'
await new Stryker({
  testRunner: 'command',
  commandRunner: { command: ['node', ...test.map((argument) => `"${argument}"`)].join(' ') },
  mutate: Object.entries(files).flatMap(([path, ranges]) =>
    ranges.map(
      ([first, last]) =>
        `${relative(core, join(root, path)).replaceAll('\\', '/')}:${first}-${last}`,
    ),
  ),
  mutator: { excludedMutations: required('MUTATION_KIND') === 'text' ? CODE : TEXTS },
  concurrency: Number(required('MUTATION_WORKERS')),
  plugins: [],
  reporters: ['json'],
  jsonReporter: { fileName: required('MUTATION_REPORT') },
  tempDirName: '.stryker-tmp',
  cleanTempDir: 'always',
  // The examples stop by themselves; this is for a run that cannot.
  timeoutMS: 60_000,
  allowConsoleColors: false,
}).runMutationTest()

import * as shared from '@{{PROJECT_NAME}}/eslint-config'

const { CATCH, defaultExportBan, mutableTypeBans, syntaxBans } = shared

const productBans = [...syntaxBans, ...mutableTypeBans, defaultExportBan]

const CLOCK_MESSAGE = 'Take the time as a value: each end reads its own clock.'
const helperBans = [
  {
    selector: CATCH,
    message: "It hides the error: let it through, or map a third party's with tryCatchAsync().",
  },
  { selector: 'NewExpression[callee.name="Date"][arguments.length=0]', message: CLOCK_MESSAGE },
  {
    selector: ':matches(Program, ExportNamedDeclaration) > VariableDeclaration[kind="let"]',
    message: 'Every caller shares it: make it inside the function.',
  },
]

export default [
  ...shared.default,
  {
    files: ['**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...productBans, ...helperBans],
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: CLOCK_MESSAGE },
      ],
      'no-restricted-globals': [
        'error',
        ...['fetch', 'process'].map((name) => ({
          name,
          message: 'Take what it reads as a value: a helper calls nothing and reads no settings.',
        })),
      ],
    },
  },
  {
    // tryCatchAsync itself.
    files: ['result.ts'],
    rules: { 'no-restricted-syntax': ['error', ...productBans] },
  },
  {
    files: ['eslint.rules.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
]

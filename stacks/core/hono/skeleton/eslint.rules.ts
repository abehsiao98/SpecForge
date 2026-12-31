import * as shared from '@{{PROJECT_NAME}}/eslint-config'
import boundaries from 'eslint-plugin-boundaries'

const { defaultExportBan, mutableTypeBans, syntaxBans } = shared

// A later block replaces a rule's option list, so each list below repeats the earlier bans.
const productBans = [...syntaxBans, ...mutableTypeBans, defaultExportBan]

const rawSqlExecuteBan = {
  selector:
    'CallExpression[callee.property.name="execute"][arguments.0.type=/^(Literal|TemplateLiteral|BinaryExpression)$/]',
  message: 'Give db.execute() a sql`…` template; a string runs as raw SQL (security.md G-7).',
}

const transactionBans = [
  {
    selector: 'CallExpression[callee.property.name="transaction"] > Identifier.arguments',
    message:
      'Write the callback in the call, db.transaction(async (tx) => ...), so lint sees it uses tx.',
  },
  {
    selector:
      'CallExpression[callee.property.name="transaction"] > :function Identifier[name="db"]:not(Property > Identifier.key)',
    message: 'Use tx inside the transaction: db runs outside it.',
  },
  {
    selector:
      'TaggedTemplateExpression[tag.name="sql"] TemplateElement[value.raw=/\\b(begin|commit|rollback|savepoint|start transaction)\\b/i]',
    message: 'Use db.transaction(async (tx) => ...), not a transaction in SQL.',
  },
]

const ROW_COLUMN = '/^(created_?at|updated_?at|version)$/i'
const ROW_COLUMN_MESSAGE =
  'Spread ...timestamps, and ...versioned for a table a PUT changes (db/rows.ts): the app fills them from its clock.'
const rowColumnBans = [
  {
    selector: `Property[value.type="CallExpression"]:matches([key.name=${ROW_COLUMN}], [key.value=${ROW_COLUMN}])`,
    message: ROW_COLUMN_MESSAGE,
  },
  {
    selector: `CallExpression:not([callee.name="pgTable"]):not([callee.property.name="table"])[arguments.0.value=${ROW_COLUMN}]`,
    message: ROW_COLUMN_MESSAGE,
  },
]

const pgEnumBan = {
  name: 'drizzle-orm/pg-core',
  importNames: ['pgEnum'],
  message: 'Store an enum as text: text({ enum: [...] }).',
}

const INPUT_READ = '/^(json|text|parseBody|formData|arrayBuffer|blob|param|query|queries)$/'
const inputMessage = 'Read input via validate() + c.req.valid(...) (security.md §5).'
const rawInputBans = [
  {
    selector: `CallExpression[callee.property.name=${INPUT_READ}][callee.object.property.name=/^(req|raw)$/]`,
    message: inputMessage,
  },
  {
    // The same read after destructuring: const { req } = c; await req.json()
    selector: `CallExpression[callee.property.name=${INPUT_READ}][callee.object.name='req']`,
    message: inputMessage,
  },
]

const sqlRawBan = {
  object: 'sql',
  property: 'raw',
  message: 'No raw SQL in product code (security.md G-7).',
}

const ENV_MESSAGE = 'Read settings from deps.config: config.ts checks them when the app starts.'
const envBan = { object: 'process', property: 'env', message: ENV_MESSAGE }
const envImportBans = ['process', 'node:process'].map((name) => ({
  name,
  importNames: ['env'],
  message: ENV_MESSAGE,
}))

const CLOCK_MESSAGE = 'Read the time from deps.clock: clock.today() for the business date.'
const clockPropertyBans = [
  { object: 'Date', property: 'now', message: CLOCK_MESSAGE },
  { object: 'Temporal', property: 'Now', message: CLOCK_MESSAGE },
]
const clockSyntaxBans = [
  { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: CLOCK_MESSAGE },
  { selector: "CallExpression[callee.name='Date']", message: CLOCK_MESSAGE },
]
const SCHEMA_CLOCK_MESSAGE =
  'A table reads no clock: ...timestamps fills the row times (db/rows.ts), and a slice gives any other time from deps.clock.'
const schemaClockBans = {
  syntax: clockSyntaxBans.map((ban) => ({ ...ban, message: SCHEMA_CLOCK_MESSAGE })),
  properties: clockPropertyBans.map((ban) => ({ ...ban, message: SCHEMA_CLOCK_MESSAGE })),
}

const sliceHookBan = {
  selector: 'CallExpression[callee.property.name=/^(use|onError|notFound)$/][arguments.length>0]',
  message:
    'A slice is mounted at "/", so .use()/.onError()/.notFound() here reaches every slice: put middleware inline, e.g. .post(path, mw, handler).',
}

const RESPONSE_MESSAGE =
  "Answer with respond(c, zXxxResponse, value) or noContent(c) (http/respond.ts): the contract's schema decides which fields go out."
const rawResponseBans = [
  {
    selector:
      'CallExpression[callee.object.name=/^(c|ctx|context|Response)$/][callee.property.name=/^(json|body|text|html|newResponse)$/]',
    message: RESPONSE_MESSAGE,
  },
  { selector: "NewExpression[callee.name='Response']", message: RESPONSE_MESSAGE },
]

const putBodyBan = {
  selector:
    'CallExpression[callee.property.name="put"] > CallExpression[callee.name="validate"][arguments.0.value="json"]:not([arguments.1.callee.name="replacement"])',
  message:
    "A PUT replaces the whole resource: validate('json', replacement(zXxxBody)) clears an optional field it leaves out.",
}

const zodImportBan = {
  regex: '^zod(/|$)',
  message:
    "Take schemas from the contract package's /zod export: a schema written here is not the contract.",
}

const refusalBans = [
  {
    selector: 'ThrowStatement > NewExpression[callee.name="Error"]',
    message:
      'The user would get a 500: return err(conflict(...)). For a value that must be there, use assertDefined().',
  },
  {
    selector: 'CatchClause',
    message:
      "It hides the error from onError, which logs it: let it through, or map a third party's with tryCatchAsync().",
  },
]

const queryPerItemBan = {
  selector:
    'CallExpression[callee.object.name="Promise"] > CallExpression.arguments[callee.property.name="map"]',
  message: 'One query for the many (inArray, values([...])), not one per item.',
}

const ownConnectionBans = [
  {
    regex: '^(pg|drizzle-orm/node-postgres)(/|$)',
    message: 'Take db from deps: the app makes the one connection pool.',
  },
  {
    regex: '/(app|config|server)\\.ts$',
    message: 'A slice takes what it needs from deps.',
  },
  {
    regex: '/db/client\\.ts$',
    importNames: ['createDatabase'],
    message: 'Take db from deps: the app makes the one connection pool.',
  },
]

const frameworkBan = {
  regex: '^(?!\\.{1,2}/|@{{PROJECT_NAME}}/|node:crypto$)',
  message:
    'A business rule outlives the web framework and the database: take what it needs as values.',
}

const FOLDER_MESSAGE =
  'Put it in src/features/, src/domain/ or src/infrastructure/: the rules are set by folder.'

export default [
  ...shared.default,
  {
    ignores: ['drizzle/**'],
  },
  {
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...productBans, rawSqlExecuteBan, ...transactionBans],
      'no-restricted-properties': ['error', sqlRawBan, envBan],
      'no-restricted-imports': ['error', { paths: [...envImportBans, pgEnumBan] }],
    },
  },
  {
    files: ['src/infrastructure/db/schema/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...productBans,
        rawSqlExecuteBan,
        ...transactionBans,
        ...rowColumnBans,
        ...schemaClockBans.syntax,
      ],
      'no-restricted-properties': ['error', sqlRawBan, envBan, ...schemaClockBans.properties],
    },
  },
  {
    files: ['src/server.ts'],
    rules: { 'no-restricted-properties': ['error', sqlRawBan] },
  },
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...productBans,
        rawSqlExecuteBan,
        ...transactionBans,
        ...clockSyntaxBans,
        ...refusalBans,
      ],
      'no-restricted-properties': ['error', sqlRawBan, envBan, ...clockPropertyBans],
      'no-restricted-imports': ['error', { patterns: [frameworkBan] }],
    },
  },
  {
    files: ['src/features/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...productBans,
        rawSqlExecuteBan,
        ...transactionBans,
        ...rawInputBans,
        ...rawResponseBans,
        putBodyBan,
        sliceHookBan,
        ...clockSyntaxBans,
        ...refusalBans,
        queryPerItemBan,
      ],
      'no-restricted-properties': ['error', sqlRawBan, envBan, ...clockPropertyBans],
      'no-restricted-imports': [
        'error',
        {
          paths: [...envImportBans, pgEnumBan],
          patterns: [zodImportBan, ...ownConnectionBans],
        },
      ],
    },
  },
  {
    files: ['**/*.ts'],
    ignores: [
      'src/features/**',
      'src/domain/**',
      'src/infrastructure/**',
      'src/{app,config,server}.ts',
      'tests/**',
      'drizzle.config.ts',
      'eslint.rules.ts',
    ],
    rules: {
      'no-restricted-syntax': ['error', { selector: 'Program', message: FOLDER_MESSAGE }],
    },
  },
  {
    // One query for the many: a query per item is slower with every row.
    files: ['src/**/*.ts'],
    rules: { 'no-await-in-loop': 'error' },
  },
  {
    // A chained Hono call is typed as Hono's own base class, which the rule takes for another class.
    files: ['src/features/*/*/route.ts'],
    rules: { '@typescript-eslint/no-unsafe-class-instance-assignment': 'off' },
  },
  {
    // The columns of a table that is a type parameter look like {} to the rule.
    files: ['src/infrastructure/db/rows.ts'],
    rules: { '@typescript-eslint/no-generated-empty-object-type': 'off' },
  },
  {
    // The log itself.
    files: ['src/infrastructure/http/trace.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    // cucumber hands the World to step functions as `this`, which arrow functions cannot receive.
    files: ['tests/**/*.ts'],
    rules: { 'func-style': 'off' },
  },
  {
    plugins: { boundaries },
    settings: {
      // Captured values are read only through `captured`, so a capture can't shadow a runtime property.
      'boundaries/legacy-templates': false,
      // Order matters: the catch-all `src` comes last, so it only claims files directly under src/.
      'boundaries/elements': [
        { type: 'feature', pattern: 'src/features/*', capture: ['slice'], partialMatch: false },
        { type: 'domain', pattern: 'src/domain', partialMatch: false },
        { type: 'infrastructure', pattern: 'src/infrastructure', partialMatch: false },
        { type: 'tests', pattern: 'tests', partialMatch: false },
        { type: 'entry', pattern: 'src', partialMatch: false },
      ],
      // Without the TS resolver, boundaries cannot resolve the imports and silently checks nothing.
      'import/resolver': {
        typescript: { project: './tsconfig.json' },
      },
    },
    rules: {
      // `{{ from.element.captured.slice }}` is filled in by boundaries at lint time, not by new-project.
      'boundaries/dependencies': [
        'error',
        {
          default: 'allow',
          policies: [
            {
              from: { element: { type: 'feature' } },
              disallow: {
                to: {
                  element: {
                    type: 'feature',
                    captured: { slice: '!{{ from.element.captured.slice }}' },
                  },
                },
              },
            },
            {
              from: { element: { type: 'domain' } },
              disallow: { to: { element: { type: ['infrastructure', 'feature'] } } },
            },
            {
              from: { element: { type: 'infrastructure' } },
              disallow: { to: { element: { type: 'feature' } } },
            },
            {
              from: { element: { type: ['feature', 'domain', 'infrastructure', 'entry'] } },
              disallow: { to: { element: { type: 'tests' } } },
            },
          ],
        },
      ],
    },
  },
]

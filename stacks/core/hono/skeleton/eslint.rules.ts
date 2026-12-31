import * as shared from '@{{PROJECT_NAME}}/eslint-config'
import boundaries from 'eslint-plugin-boundaries'

const { CATCH, defaultExportBan, mutableTypeBans, stepBans, syntaxBans } = shared

// A later block replaces a rule's option list, so each list below repeats the earlier bans.
const classBan = {
  selector: ':matches(ClassDeclaration, ClassExpression):not([superClass.name="Error"])',
  message: 'Write functions that take what they need: what a file does not export stays private.',
}
const productBans = [...syntaxBans, ...mutableTypeBans, defaultExportBan, classBan]

const rawSqlExecuteBan = {
  selector:
    'CallExpression[callee.property.name="execute"][arguments.length>0][arguments.0.type!=/^(TaggedTemplate|Object)Expression$/]',
  message: 'Give db.execute() a sql`…` template; a string runs as raw SQL (security.md G-7).',
}

const transactionBans = [
  {
    selector: 'CallExpression[callee.property.name="transaction"]',
    message:
      'Returning err() would keep what it wrote: use inTransaction(db, async (tx) => ...) (db/transaction.ts), which undoes it.',
  },
  {
    selector: 'CallExpression[callee.name="inTransaction"]:not([arguments.1.type=/Function/])',
    message:
      'Write the callback in the call, inTransaction(db, async (tx) => ...), so lint sees it uses tx.',
  },
  {
    selector:
      'CallExpression[callee.name="inTransaction"] > :function Identifier[name="db"]:not(Property > Identifier.key)',
    message: 'Use tx inside the transaction: db runs outside it.',
  },
  {
    selector: 'CallExpression[callee.name="inTransaction"] > :function > .params:not([name="tx"])',
    message: 'Call it tx: lint knows it by that name.',
  },
  {
    selector: 'CallExpression[callee.name="inTransaction"] CallExpression[callee.name="fetch"]',
    message:
      'The rows stay locked until the other service answers, and a rollback does not undo the call: make it outside the transaction.',
  },
  {
    selector:
      'TaggedTemplateExpression[tag.name="sql"] TemplateElement[value.raw=/\\b(begin|commit|rollback|savepoint|start transaction)\\b/i]',
    message: 'Use inTransaction(db, async (tx) => ...), not a transaction in SQL.',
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

const INPUT_READ = '/^(json|text|parseBody|formData|arrayBuffer|blob|param|query|queries|header)$/'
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
  {
    selector:
      'MemberExpression[property.name=/^(url|raw)$/]:matches([object.name="req"], [object.property.name="req"])',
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
  {
    selector:
      'CallExpression[callee.property.name=/^((get|set)(UTC)?(FullYear|Month|Date|Day|Hours|Minutes)|getTimezoneOffset|to(Locale)?(Date|Time)String)$/]',
    message:
      "It uses the server's time zone or UTC, not the business's: use clock.today(), or Temporal with BUSINESS_TIME_ZONE.",
  },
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
    selector: 'ThrowStatement > NewExpression',
    message:
      'The user would not see why: return err(conflict(...)). For a value that must be there, use assertDefined().',
  },
  {
    selector: CATCH,
    message:
      "It hides the error from onError, which logs it: let it through, or map a third party's with tryCatchAsync().",
  },
]

const QUERY_PER_ITEM = 'One query for the many (inArray, values([...])), not one per item.'
const queryPerItemBans = [
  {
    selector:
      'CallExpression[callee.object.name="Promise"] > CallExpression.arguments[callee.property.name="map"]',
    message: QUERY_PER_ITEM,
  },
  {
    // The queries made first and awaited together later.
    selector:
      'CallExpression[callee.property.name="map"] > :function CallExpression[callee.object.name=/^(db|tx)$/]',
    message: QUERY_PER_ITEM,
  },
]

const WHOLE_TABLE =
  'Without .where() it changes every row. When that is what the rule says, write .where(sql`true`).'
const wholeTableBans = [
  {
    selector:
      'CallExpression[callee.property.name="delete"][callee.object.name=/^(db|tx)$/]:not(MemberExpression[property.name="where"] > CallExpression)',
    message: WHOLE_TABLE,
  },
  {
    selector:
      'CallExpression[callee.property.name="set"][callee.object.callee.property.name="update"]:not(MemberExpression[property.name="where"] CallExpression)',
    message: WHOLE_TABLE,
  },
]

const wholeReadBan = {
  selector:
    'CallExpression[callee.property.name=/^(filter|find|findLast|slice|some|every|toSorted|reduce)$/] > MemberExpression > AwaitExpression.object:has(CallExpression[callee.object.name=/^(db|tx)$/][callee.property.name=/^select/]):not(:has(MemberExpression[property.name=/^(where|limit)$/]))',
  message:
    'It reads the whole table first: filter, sort and page in the query (.where(), .orderBy(), readPage()).',
}

const MODULE_STATE =
  'Every request shares it, and a restart loses it: keep it in the database, or make it inside the function.'
const moduleStateBans = [
  {
    selector: ':matches(Program, ExportNamedDeclaration) > VariableDeclaration[kind="let"]',
    message: MODULE_STATE,
  },
  {
    selector:
      ':matches(Program, ExportNamedDeclaration) > VariableDeclaration > VariableDeclarator > :matches(NewExpression[callee.name=/^(Weak)?(Map|Set)$/][arguments.length=0], ObjectExpression[properties.length=0], ArrayExpression[elements.length=0])',
    message: MODULE_STATE,
  },
]

const changeInPlaceBan = {
  selector:
    ':matches(AssignmentExpression > MemberExpression.left, UpdateExpression > MemberExpression)',
  message: 'Change data by making a new object: this one may be shared by every request.',
}

const databaseNameBan = {
  selector: 'Property[key.name="db"][value.type="Identifier"][value.name!="db"]',
  message: 'Call it db: lint knows it by that name.',
}

const securityBans = [
  {
    selector:
      'CallExpression[callee.name="log"] Property[key.name=/(password|secret|token|authorization|cookie|email|phone)$/i]',
    message: 'No secret or personal data in the log (security.md G-5).',
  },
  {
    selector:
      'CallExpression[callee.name=/^set(Signed)?Cookie$/]:not(:has(Property[key.name="httpOnly"]):has(Property[key.name="secure"]):has(Property[key.name="sameSite"]))',
    message: 'Give httpOnly, secure and sameSite (security.md §2).',
  },
  {
    selector:
      'CallExpression[callee.property.name="header"][arguments.0.value=/^(set-cookie|access-control-.*)$/i]',
    message: 'A cookie goes through setCookie(); CORS is set once, in app.ts (security.md §2, §4).',
  },
  {
    selector: 'CallExpression[callee.property.name="redirect"][arguments.0.type!="Literal"]',
    message: 'A computed address can send the user to another site: write the address here.',
  },
  {
    selector: 'CallExpression[callee.name="createHash"][arguments.0.value=/^(md5|sha-?1)$/i]',
    message: 'It is broken: use sha256, and scrypt for a password.',
  },
  {
    selector:
      ':matches(NewExpression, CallExpression)[callee.name="RegExp"][arguments.0.type!="Literal"]',
    message: 'A pattern from a request can hang the server: write the pattern as /…/.',
  },
]

// The value of a request may fill in a part of the address or the name, never choose the host or the folder.
const OUR_ADDRESS = [
  '[arguments.0.type="Literal"]',
  '[arguments.0.quasis.0.value.raw=/^https:\\/\\/[^/]+\\//]',
  '[arguments.0.expressions.0.object.name="config"][arguments.0.quasis.0.value.raw=""][arguments.0.quasis.1.value.raw=/^\\//]',
].join(', ')
const OUTSIDE_CLIENT = 'Call another service with fetch(): lint checks its address there.'
const FILE_CALL =
  '/^(readFile|writeFile|appendFile|copyFile|unlink|rm|rmdir|readdir|createReadStream|createWriteStream)$/'
const FILE_CALLS = `CallExpression:matches([callee.name=${FILE_CALL}], [callee.object.name="fs"][callee.property.name=${FILE_CALL}])`
const FILE_MESSAGE =
  'A name from a request can reach any file: join(config.xxx, basename(name)), or a name written here (security.md G-9).'
const requestChoosesBans = [
  {
    selector: `CallExpression[callee.name="fetch"]:not(:matches(${OUR_ADDRESS}))`,
    message:
      'A computed address can reach a server inside: in the call, write config.xxxUrl and then the path (security.md G-3).',
  },
  {
    selector: `${FILE_CALLS}:not(:matches([arguments.0.type="Literal"], [arguments.0.callee.name="join"]))`,
    message: FILE_MESSAGE,
  },
  {
    selector: `${FILE_CALLS} > CallExpression.arguments[callee.name="join"] > :matches(.arguments:first-child:not(Literal):not([object.name="config"]):not([object.type="MetaProperty"]), .arguments:not(:first-child):not(Literal):not(CallExpression[callee.name="basename"]))`,
    message: FILE_MESSAGE,
  },
]

const blockingBans = [
  {
    selector: 'CallExpression:matches([callee.name=/Sync$/], [callee.property.name=/Sync$/])',
    message: 'Every other request waits for it: use the async one.',
  },
]
const exitBan = {
  object: 'process',
  property: 'exit',
  message: 'It stops the server for everyone: throw, and onError answers 500.',
}
const TIMER = 'The work is lost when the server restarts, and nobody sees it fail: await it.'
const timerBans = ['setTimeout', 'setInterval', 'setImmediate'].map((name) => ({
  name,
  message: TIMER,
}))

const timeZoneBan = {
  selector:
    'CallExpression[callee.name="timestamp"]:not(:has(Property[key.name="withTimezone"][value.value=true]))',
  message: 'Write timestamp({ withTimezone: true }): without it the zone is lost.',
}

const UUID_MESSAGE = 'Keys are UUID v7: use randomUUIDv7() from node:crypto.'
const uuidImportBan = { name: 'node:crypto', importNames: ['randomUUID'], message: UUID_MESSAGE }
const uuidPropertyBan = { object: 'crypto', property: 'randomUUID', message: UUID_MESSAGE }

const shellBan = {
  name: 'node:child_process',
  message: 'No system commands in product code: a value from a request could run as one.',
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

const outsideClientBan = {
  regex: '^((node:)?https?2?|undici|axios|got|ky|node-fetch)$',
  message: OUTSIDE_CLIENT,
}

const frameworkBan = {
  regex: '^(?!\\.{1,2}/|@{{PROJECT_NAME}}/|node:crypto$)',
  message:
    'A business rule outlives the web framework and the database: take what it needs as values.',
}

const FOLDER_MESSAGE =
  'Put it in src/features/, src/domain/ or src/infrastructure/: the rules are set by folder.'

// The template's own files, which stack.ts protects. Any other is the product's, held to the rules of a slice.
const TEMPLATE_INFRASTRUCTURE = [
  'src/infrastructure/db/{client,conflicts,migrate,paging,rows,transaction}.ts',
  'src/infrastructure/{http,routing,time}/**',
]
const PRODUCT_CODE = {
  files: ['src/{features,infrastructure}/**/*.ts'],
  ignores: [...TEMPLATE_INFRASTRUCTURE, 'src/infrastructure/db/schema/**'],
}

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
        timeZoneBan,
        ...schemaClockBans.syntax,
      ],
      'no-restricted-properties': ['error', sqlRawBan, envBan, ...schemaClockBans.properties],
    },
  },
  {
    // The one place that calls Drizzle's own transaction().
    files: ['src/infrastructure/db/transaction.ts'],
    rules: { 'no-restricted-syntax': ['error', ...productBans, rawSqlExecuteBan] },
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
        ...moduleStateBans,
        changeInPlaceBan,
        ...securityBans,
      ],
      'no-restricted-properties': [
        'error',
        sqlRawBan,
        envBan,
        ...clockPropertyBans,
        uuidPropertyBan,
      ],
      'no-restricted-imports': ['error', { paths: [uuidImportBan], patterns: [frameworkBan] }],
    },
  },
  {
    ...PRODUCT_CODE,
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
        ...queryPerItemBans,
        ...wholeTableBans,
        wholeReadBan,
        ...moduleStateBans,
        changeInPlaceBan,
        databaseNameBan,
        ...securityBans,
        ...requestChoosesBans,
        ...blockingBans,
      ],
      'no-restricted-properties': [
        'error',
        sqlRawBan,
        envBan,
        ...clockPropertyBans,
        uuidPropertyBan,
        exitBan,
        { object: 'globalThis', property: 'fetch', message: OUTSIDE_CLIENT },
      ],
      'no-restricted-globals': ['error', ...timerBans],
      'no-restricted-imports': [
        'error',
        {
          paths: [...envImportBans, pgEnumBan, uuidImportBan, shellBan],
          patterns: [zodImportBan, ...ownConnectionBans, outsideClientBan],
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
    // Not even with void: a write nobody waits for fails after the answer said it worked.
    files: ['src/{features,domain,infrastructure}/**/*.ts'],
    ignores: TEMPLATE_INFRASTRUCTURE,
    rules: { '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: false }] },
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
    rules: {
      'func-style': 'off',
      'no-restricted-syntax': ['error', ...syntaxBans, ...mutableTypeBans, ...stepBans],
    },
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
              disallow: { to: { element: { type: ['infrastructure', 'feature', 'entry'] } } },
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

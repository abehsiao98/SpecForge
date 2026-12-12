import sharedConfig from '@{{PROJECT_NAME}}/eslint-config'
import boundaries from 'eslint-plugin-boundaries'

// Loaded through eslint.config.mjs, a one-line re-export (§7). Node runs this file directly (type
// stripping), so keep it erasable TS. Left unannotated on purpose: typescript-eslint's config type
// does not fit ESLint's `Linter.Config` under exactOptionalPropertyTypes, and ESLint validates the
// config shape itself when it loads it.

// A later config object replaces a rule's whole option list, so each no-restricted-syntax list
// below repeats the shared enum ban and the bans of the broader block before it.
const enumBan = {
  selector: 'TSEnumDeclaration',
  message: 'Use const object + union type instead of enum.',
}

// db.execute() and tx.execute() run a string as raw SQL; only a sql`…` template parameterizes
// values. This catches a string written in the call; a string kept in a variable is left to review.
const rawSqlExecuteBan = {
  selector:
    'CallExpression[callee.property.name="execute"][arguments.0.type=/^(Literal|TemplateLiteral|BinaryExpression)$/]',
  message: 'Give db.execute() a sql`…` template; a string runs as raw SQL (security.md G-7).',
}

// Request input comes only from validate() + c.req.valid(...): c.req.json(), c.req.param(),
// c.req.query(), c.req.raw.json(), … would skip validation.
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

// Every slice is mounted at "/", so middleware or an error handler that a slice registers would
// run for every slice mounted after it and for 404s. c.notFound() in a handler takes no argument
// and stays allowed.
const sliceHookBan = {
  selector: 'CallExpression[callee.property.name=/^(use|onError|notFound)$/][arguments.length>0]',
  message:
    'A slice is mounted at "/", so .use()/.onError()/.notFound() here reaches every slice: put middleware inline, e.g. .post(path, mw, handler).',
}

export default [
  ...sharedConfig,
  {
    ignores: ['drizzle/**'],
  },
  {
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', enumBan, rawSqlExecuteBan],
      'no-restricted-properties': [
        'error',
        {
          object: 'sql',
          property: 'raw',
          message: 'No raw SQL in product code (security.md G-7).',
        },
      ],
    },
  },
  {
    // Comes after the src/** block, so for feature files this list replaces that one.
    files: ['src/features/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', enumBan, rawSqlExecuteBan, ...rawInputBans, sliceHookBan],
    },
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
      // Anchored at the package root (partialMatch: false). Order matters: the catch-all `src`
      // element comes last, so it only claims files directly under src/ (app.ts, server.ts, …).
      'boundaries/elements': [
        { type: 'feature', pattern: 'src/features/*', capture: ['slice'], partialMatch: false },
        { type: 'domain', pattern: 'src/domain', partialMatch: false },
        { type: 'infrastructure', pattern: 'src/infrastructure', partialMatch: false },
        { type: 'tests', pattern: 'tests', partialMatch: false },
        { type: 'entry', pattern: 'src', partialMatch: false },
      ],
      // boundaries resolves imports through import/resolver; without the TS resolver it skips them.
      'import/resolver': {
        typescript: { project: './tsconfig.json' },
      },
    },
    rules: {
      // The three .NET ArchUnit rules. `{{ from.element.captured.slice }}` below is a boundaries
      // template filled in at lint time, not an init placeholder.
      'boundaries/dependencies': [
        'error',
        {
          default: 'allow',
          policies: [
            {
              // Feature slices never import each other.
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
              disallow: { to: { element: { type: 'infrastructure' } } },
            },
            {
              // Product code never depends on tests.
              from: { element: { type: ['feature', 'domain', 'infrastructure', 'entry'] } },
              disallow: { to: { element: { type: 'tests' } } },
            },
          ],
        },
      ],
    },
  },
]

import sharedConfig from '@{{PROJECT_NAME}}/eslint-config'
import boundaries from 'eslint-plugin-boundaries'

// Loaded through eslint.config.mjs, a one-line re-export (§7). Node runs this file directly (type
// stripping), so keep it erasable TS. Left unannotated on purpose: typescript-eslint's config type
// does not fit ESLint's `Linter.Config` under exactOptionalPropertyTypes, and ESLint validates the
// config shape itself when it loads it.
export default [
  ...sharedConfig,
  {
    ignores: ['drizzle/**'],
  },
  {
    // A later config object replaces a rule's whole option list, so the shared enum ban is repeated.
    files: ['src/features/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSEnumDeclaration',
          message: 'Use const object + union type instead of enum.',
        },
        {
          // c.req.json(), c.req.raw.json(), …: request input comes only from validate().
          selector:
            'CallExpression[callee.property.name=/^(json|text|parseBody|formData|arrayBuffer|blob)$/][callee.object.property.name=/^(req|raw)$/]',
          message: 'Read input via validate() + c.req.valid(...) (security.md §5).',
        },
        {
          // The same read after destructuring: const { req } = c; await req.json()
          selector:
            "CallExpression[callee.property.name=/^(json|text|parseBody|formData|arrayBuffer|blob)$/][callee.object.name='req']",
          message: 'Read input via validate() + c.req.valid(...) (security.md §5).',
        },
      ],
    },
  },
  {
    files: ['src/**/*.ts'],
    rules: {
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

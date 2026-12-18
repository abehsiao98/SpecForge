import sharedConfig from '@{{PROJECT_NAME}}/eslint-config'
import boundaries from 'eslint-plugin-boundaries'

const NO_FETCH = 'Call the backend through lib/api.ts, not fetch (security.md G-1).'
const OWN_REQUEST = 'Call the backend through lib/api.ts (security.md G-1).'
const NODE_HTTP = ['http', 'https', 'http2'].flatMap((name) => [name, `node:${name}`])

const fetchPropertyBans = [
  { object: 'window', property: 'fetch', message: NO_FETCH },
  { object: 'globalThis', property: 'fetch', message: NO_FETCH },
  { object: 'self', property: 'fetch', message: NO_FETCH },
  { object: 'global', property: 'fetch', message: NO_FETCH },
  { object: 'navigator', property: 'sendBeacon', message: OWN_REQUEST },
]

// lib/config.ts reads the settings and checks them when the app starts; the tools' own config files
// read theirs.
const envBan = {
  object: 'process',
  property: 'env',
  message: 'Read settings from lib/config.ts, the one file that reads and checks them.',
}

// Unannotated: typescript-eslint's type misfits Linter.Config under exactOptionalPropertyTypes.
export default [
  ...sharedConfig,
  {
    ignores: ['.next/**', '.features-gen/**'],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: NO_FETCH },
        { name: 'XMLHttpRequest', message: OWN_REQUEST },
        { name: 'EventSource', message: OWN_REQUEST },
      ],
      'no-restricted-properties': ['error', ...fetchPropertyBans, envBan],
    },
  },
  {
    // A later block replaces the rule's list, so this one repeats the others.
    files: ['lib/config.ts', '*.config.ts'],
    rules: { 'no-restricted-properties': ['error', ...fetchPropertyBans] },
  },
  {
    // lib/api.ts sets the backend's address before the app calls it; the tests set the test core's.
    // Types may come from anywhere.
    files: ['**/*.ts', '**/*.tsx'],
    ignores: ['lib/api.ts', 'e2e/**'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@{{PROJECT_NAME}}/contracts',
              allowTypeImports: true,
              message: 'Import it from lib/api.ts, which sets the address (security.md G-1).',
            },
            ...NODE_HTTP.map((name) => ({ name, allowTypeImports: true, message: OWN_REQUEST })),
          ],
        },
      ],
    },
  },
  {
    // shadcn writes these and may rewrite them: they keep its function declarations and interfaces.
    files: ['components/ui/**', 'hooks/**'],
    rules: {
      'func-style': 'off',
      '@typescript-eslint/consistent-type-definitions': 'off',
    },
  },
  {
    files: ['e2e/**/*.ts'],
    rules: {
      'func-style': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    plugins: { boundaries },
    settings: {
      'boundaries/elements': [
        { type: 'app', pattern: 'app', partialMatch: false },
        { type: 'components', pattern: 'components', partialMatch: false },
        { type: 'lib', pattern: 'lib', partialMatch: false },
        { type: 'store', pattern: 'store', partialMatch: false },
      ],
      // Without the TS resolver, boundaries cannot resolve the imports and silently checks nothing.
      'import/resolver': {
        typescript: {
          alwaysTryTypes: true,
          project: './tsconfig.json',
        },
      },
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            {
              from: { element: { type: 'app' } },
              allow: {
                to: [
                  { element: { type: 'components' } },
                  { element: { type: 'lib' } },
                  { element: { type: 'store' } },
                ],
              },
            },
            {
              from: { element: { type: 'components' } },
              allow: { to: [{ element: { type: 'lib' } }, { element: { type: 'store' } }] },
            },
            {
              from: { element: { type: 'store' } },
              allow: { to: { element: { type: 'lib' } } },
            },
          ],
        },
      ],
    },
  },
]

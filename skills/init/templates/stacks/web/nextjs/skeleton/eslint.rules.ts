import sharedConfig from '@{{PROJECT_NAME}}/eslint-config'
import boundaries from 'eslint-plugin-boundaries'

// Loaded through eslint.config.mjs, a one-line re-export (§7). Node runs this file directly (type
// stripping), so keep it erasable TS. Left unannotated on purpose: typescript-eslint's config type
// does not fit ESLint's `Linter.Config` under exactOptionalPropertyTypes, and ESLint validates the
// config shape itself when it loads it.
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
        {
          name: 'fetch',
          message: 'Use serverFetch / clientFetch, not native fetch (security.md G-1).',
        },
      ],
    },
  },
  {
    files: ['lib/server-fetch.ts', 'lib/client-fetch.ts'],
    rules: { 'no-restricted-globals': 'off' },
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
      // boundaries delegates import resolution to import/resolver; without the TS resolver it
      // can't resolve extensionless .ts/.tsx imports and silently skips the check (dead rule).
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
  {
    files: ['app/**/page.tsx', 'app/**/layout.tsx', 'app/api/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/client-fetch*', '**/clientFetch*'],
              message:
                'RSC/Route Handlers must use serverFetch, not clientFetch (security.md G-1).',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['components/**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/server-fetch*', '**/serverFetch*', 'next/headers'],
              message:
                'Client Components must use clientFetch, not serverFetch/cookies() (security.md G-1).',
            },
          ],
        },
      ],
    },
  },
]

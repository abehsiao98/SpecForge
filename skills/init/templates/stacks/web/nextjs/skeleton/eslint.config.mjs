import sharedConfig from '@{{PROJECT_NAME}}/eslint-config'
import boundaries from 'eslint-plugin-boundaries'

export default [
  ...sharedConfig,
  {
    ignores: ['lib/api/**', '.next/**', '.features-gen/**'],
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
        { type: 'app', pattern: 'app/*' },
        { type: 'components', pattern: 'components/*' },
        { type: 'lib', pattern: 'lib/*' },
        { type: 'store', pattern: 'store/*' },
      ],
    },
    rules: {
      'boundaries/element-types': [
        'error',
        {
          default: 'disallow',
          rules: [
            { from: 'app', allow: ['components', 'lib', 'store'] },
            { from: 'components', allow: ['lib', 'store'] },
            { from: 'store', allow: ['lib'] },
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

import * as shared from '@{{PROJECT_NAME}}/eslint-config'

const { defaultExportBan, mutableTypeBans, syntaxBans } = shared

export default [
  ...shared.default,
  {
    files: ['**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...syntaxBans, ...mutableTypeBans, defaultExportBan],
      // A check nobody waits for is a check that never fails.
      '@typescript-eslint/no-floating-promises': ['error', { ignoreVoid: false }],
    },
  },
  {
    files: ['eslint.rules.ts'],
    rules: { 'no-restricted-syntax': 'off' },
  },
]

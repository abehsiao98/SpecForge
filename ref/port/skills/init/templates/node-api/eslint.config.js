import sharedConfig from '@{{PROJECT_NAME}}/eslint-config'
import boundaries from 'eslint-plugin-boundaries'

export default [
  ...sharedConfig,
  {
    ignores: ['src/generated/**', 'dist/**'],
  },
  {
    files: ['src/**/*.ts'],
    rules: {
      'no-console': 'error',
      'no-restricted-syntax': [
        'error',
        { selector: 'TSEnumDeclaration', message: 'Use const object + union type instead of enum.' },
        { selector: 'MemberExpression[property.name="$queryRaw"]', message: 'Raw SQL is banned in production code. Use Prisma Client methods instead.' },
        { selector: 'MemberExpression[property.name="$queryRawUnsafe"]', message: 'Raw SQL is banned in production code. Use Prisma Client methods instead.' },
        { selector: 'MemberExpression[property.name="$executeRaw"]', message: 'Raw SQL is banned in production code. Use Prisma Client methods instead.' },
        { selector: 'MemberExpression[property.name="$executeRawUnsafe"]', message: 'Raw SQL is banned in production code. Use Prisma Client methods instead.' },
      ],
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
        { type: 'feature', pattern: 'src/features/*' },
        { type: 'shared', pattern: 'src/shared/*' },
        { type: 'generated', pattern: 'src/generated/*' },
      ],
    },
    rules: {
      'boundaries/element-types': [
        'error',
        {
          default: 'disallow',
          rules: [
            { from: 'feature', allow: ['shared', 'generated'] },
            { from: 'shared', allow: ['shared', 'generated'] },
          ],
        },
      ],
    },
  },
]

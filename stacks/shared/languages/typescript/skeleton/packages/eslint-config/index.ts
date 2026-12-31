import tseslint from 'typescript-eslint'

// A block that sets no-restricted-syntax replaces the whole list, so it spreads this one first.
export const syntaxBans = [
  {
    selector:
      'CallExpression[callee.object.name="JSON"][callee.property.name="parse"] > CallExpression[callee.object.name="JSON"][callee.property.name="stringify"]',
    message: 'Use structuredClone().',
  },
  {
    selector: 'CallExpression[callee.property.name=/^(sort|reverse|splice)$/]',
    message: 'It changes the array in place: use toSorted(), toReversed() or toSpliced().',
  },
  {
    selector: 'CallExpression[callee.property.name="then"]',
    message: 'Use async and await.',
  },
  {
    selector: 'MemberExpression[object.name="Math"][property.name="random"]',
    message: 'It can be guessed: use the crypto module.',
  },
  {
    selector: 'ImportDeclaration[source.value=/^\\..*\\.js$/]',
    message: 'Import the .ts file: Node runs it as it is.',
  },
  {
    // An error, and cucumber's World, are classes to extend by design.
    selector: 'ClassDeclaration[superClass]:not([superClass.name=/^(Error|World)$/])',
    message: 'Share code through functions and modules, not inheritance.',
  },
]

export const mutableTypeBans = [
  {
    selector: 'TSPropertySignature[readonly!=true]',
    message: 'Mark it readonly, and change data by making a new object.',
  },
  {
    selector: 'TSPropertySignature > TSTypeAnnotation > TSArrayType',
    message: 'Write readonly T[].',
  },
]

export const defaultExportBan = {
  selector: ':matches(ExportDefaultDeclaration, ExportSpecifier[exported.name="default"])',
  message: 'Use a named export.',
}

export default tseslint.config({
  files: ['**/*.ts', '**/*.tsx'],
  // A rule is switched off only in the (protected) config, never by a comment in the code.
  linterOptions: { noInlineConfig: true },
  extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
  languageOptions: {
    parserOptions: {
      projectService: true,
    },
  },
  rules: {
    '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
    '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
    '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    '@typescript-eslint/no-unsafe-type-assertion': 'error',
    '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    '@typescript-eslint/switch-exhaustiveness-check': 'error',
    '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true }],
    'func-style': ['error', 'expression'],
    'max-depth': ['error', 3],
    'no-console': 'error',
    'no-empty': 'error',
    'no-nested-ternary': 'error',
    'no-param-reassign': ['error', { props: true }],
    'no-warning-comments': ['error', { terms: ['biome-ignore'], location: 'start' }],
    'prefer-object-has-own': 'error',
    'prefer-object-spread': 'error',
    'preserve-caught-error': 'error',
    'no-restricted-syntax': ['error', ...syntaxBans, ...mutableTypeBans],
  },
})

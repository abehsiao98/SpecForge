import * as shared from '@{{PROJECT_NAME}}/eslint-config'
import boundaries from 'eslint-plugin-boundaries'
import reactHooks from 'eslint-plugin-react-hooks'

const { CATCH, defaultExportBan, mutableTypeBans, stepBans, syntaxBans } = shared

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

const STORAGE =
  'Any script on the page can read it: never a token. For a UI choice, use the persist of a Zustand store.'
const DIALOG = 'It stops the whole page: show it in the page.'
const pageBans = [
  { name: 'localStorage', message: STORAGE },
  { name: 'sessionStorage', message: STORAGE },
  { name: 'alert', message: DIALOG },
  { name: 'confirm', message: DIALOG },
  { name: 'prompt', message: DIALOG },
]
const pagePropertyBans = ['window', 'globalThis'].flatMap((object) =>
  pageBans.map(({ name, message }) => ({ object, property: name, message })),
)

const globalBans = [
  { name: 'fetch', message: NO_FETCH },
  { name: 'XMLHttpRequest', message: OWN_REQUEST },
  { name: 'EventSource', message: OWN_REQUEST },
  ...pageBans,
]
const TIMER = 'Put it in a hook whose effect clears it: here every render starts another.'

const envBan = {
  object: 'process',
  property: 'env',
  message: 'Read settings from lib/config.ts, the one file that reads and checks them.',
}

const generatedUiBans = [
  ...syntaxBans,
  {
    selector: 'ExpressionStatement[directive="use server"]',
    message: 'No Server Actions: call the core through lib/api.ts.',
  },
  {
    selector:
      'Property[key.name="queryKey"] > ArrayExpression, Property[key.name="queryKey"] > TSAsExpression > ArrayExpression',
    message: "Use the contract's generated xxxOptions() or xxxQueryKey() (lib/api.ts).",
  },
]

const webBans = [
  ...generatedUiBans,
  ...mutableTypeBans,
  {
    selector: CATCH,
    message:
      'The user would not see it fail: show isError or error of useQuery or useMutation, or let it reach error.tsx.',
  },
  {
    selector:
      ':matches(CallExpression[callee.object.name="router"][callee.property.name=/^(push|replace)$/], CallExpression[callee.object.callee.name="useRouter"][callee.property.name=/^(push|replace)$/], CallExpression[callee.name=/^(redirect|permanentRedirect)$/])[arguments.0.type=/^(Identifier|MemberExpression|CallExpression|LogicalExpression)$/]',
    message:
      'A computed address can send the user to another site: write the path here, with only its values filled in.',
  },
  {
    // React.useEffect would also get past the ban on importing it.
    selector:
      'ImportDeclaration[source.value="react"] > :matches(ImportDefaultSpecifier, ImportNamespaceSpecifier)',
    message: 'Import what you use by name; JSX does not need React.',
  },
  {
    selector:
      ':matches(AssignmentExpression > MemberExpression.left[property.name=/^(innerHTML|outerHTML)$/], CallExpression[callee.property.name="insertAdjacentHTML"])',
    message: 'It runs whatever script the text holds: render the text with JSX.',
  },
  {
    selector:
      'JSXExpressionContainer > LogicalExpression[operator="&&"] > MemberExpression.left[property.name="length"]',
    message: 'An empty list shows a 0 on the page: compare it, items.length > 0 && ...',
  },
  {
    selector: 'JSXAttribute[name.name="style"] Property > Literal.value',
    message: 'Use a class: style is for a value computed while rendering.',
  },
  {
    selector:
      ':matches(FunctionDeclaration, ArrowFunctionExpression):has(CallExpression[callee.name=/^use(Suspense)?Query$/]) CallExpression[callee.name="useState"] > .arguments:matches(Identifier[name="data"], :has(Identifier[name="data"]))',
    message:
      'The copy goes stale: read data where you show it, and keep only what the user changed.',
  },
  {
    selector: 'JSXAttribute[name.name="srcDoc"]',
    message: 'It runs whatever script the text holds: render the text with JSX.',
  },
  {
    selector: 'MemberExpression[object.name="document"][property.name="cookie"]',
    message:
      'Any script on the page can read it: the core sets cookies, HttpOnly (security.md §2).',
  },
  {
    selector:
      ':matches(AssignmentExpression > MemberExpression.left:matches([property.name="location"], [object.name="location"], [object.property.name="location"]), CallExpression[callee.property.name=/^(assign|replace)$/]:matches([callee.object.name="location"], [callee.object.property.name="location"]), CallExpression[callee.object.name="window"][callee.property.name="open"])',
    message: 'Go to a page with <Link> or useRouter(), and to another site with <a href>.',
  },
  {
    selector:
      'JSXOpeningElement[name.name=/^(input|select|textarea|Input|Textarea)$/]:not(:has(> JSXAttribute[name.name=/^(id|aria-label|aria-labelledby)$/])):not(:has(> JSXAttribute[name.name="type"][value.value="hidden"])):not(:has(> JSXSpreadAttribute)):not(JSXElement[openingElement.name.name=/^(label|Label)$/] *)',
    message:
      'Nobody can tell what it is for: give it an id that a <label htmlFor> names, or aria-label.',
  },
]

const browserStepBans = [
  {
    selector: 'CallExpression[callee.property.name="waitForTimeout"]',
    message: 'Wait for what the user sees: await expect(...).toBeVisible().',
  },
  {
    selector: 'CallExpression[callee.property.name=/^(route|routeFromHAR|routeWebSocket)$/]',
    message: 'No made-up answers: the scenario runs against the real core.',
  },
  {
    selector:
      'CallExpression[callee.name="expect"] > AwaitExpression > CallExpression[callee.property.name=/^(is[A-Z]|textContent|innerText|inputValue|count$)/]',
    message:
      'It looks once, too early or too late: await expect(locator).toBeVisible(), toHaveText()...',
  },
]

const CLOCK_MESSAGE =
  'Take the time from a function in lib/ that uses BUSINESS_TIME_ZONE; a rule about time belongs in the core.'
const clockBans = [
  { selector: 'NewExpression[callee.name="Date"][arguments.length=0]', message: CLOCK_MESSAGE },
  {
    selector: 'CallExpression[callee.object.name="Date"][callee.property.name="now"]',
    message: CLOCK_MESSAGE,
  },
  {
    // A number has toLocaleString() too: only a date written in the call is told apart.
    selector:
      ':matches(CallExpression[callee.property.name=/^(get(UTC)?(FullYear|Month|Date|Day|Hours|Minutes)|to(Locale)?(Date|Time)String)$/], CallExpression[callee.property.name="toLocaleString"][callee.object.callee.name="Date"], NewExpression[callee.object.name="Intl"][callee.property.name="DateTimeFormat"])',
    message: CLOCK_MESSAGE,
  },
]

const fetchInEffectBan = {
  selector: 'CallExpression[callee.name=/^use(Layout|Insertion)?Effect$/] AwaitExpression',
  message: 'Data comes from useQuery (lib/api.ts), not from an effect.',
}

const fetchAroundEffectBan = {
  // The call hidden in a function of its own, which the effect then runs.
  selector:
    'Program:has(ImportSpecifier[imported.name=/^use(Layout|Insertion)?Effect$/]):has(ImportDeclaration[importKind="value"][source.value=/lib.api$/]) CallExpression[callee.type="Identifier"][callee.name=/^(get|list|create|update|delete)[A-Z]/]:not([callee.name=/(Options|Mutation|Key)$/])',
  message: 'Data comes from useQuery (lib/api.ts), not from an effect.',
}

const FOLDER_MESSAGE =
  'Put it in app/, components/, hooks/, lib/ or store/: the rules are set by folder.'

// Written by shadcn.
const GENERATED_UI = ['components/ui/**', 'hooks/use-mobile.ts']

const EFFECT_MESSAGE =
  'Data comes from useQuery, a computed value is computed while rendering, and what a click does goes in its handler.'

export default [
  ...shared.default,
  // The fixtures of Playwright take a function called use, which is no hook.
  { ...reactHooks.configs.flat.recommended, ignores: ['e2e/**'] },
  {
    ignores: ['.next/**', '.features-gen/**'],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'no-restricted-globals': ['error', ...globalBans],
      'no-restricted-properties': ['error', ...fetchPropertyBans, ...pagePropertyBans, envBan],
    },
  },
  {
    // A later block replaces the rule's list, so this one repeats the others.
    files: ['lib/config.ts', '*.config.ts'],
    rules: { 'no-restricted-properties': ['error', ...fetchPropertyBans] },
  },
  {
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
            {
              name: '@{{PROJECT_NAME}}/contracts/react-query',
              allowTypeImports: true,
              message: 'Import it from lib/api.ts, which sets the address (security.md G-1).',
            },
            { name: 'pg', message: 'The core keeps the data: call it through lib/api.ts.' },
            ...NODE_HTTP.map((name) => ({ name, allowTypeImports: true, message: OWN_REQUEST })),
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: { 'no-restricted-syntax': ['error', ...webBans] },
  },
  {
    files: ['lib/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...webBans, defaultExportBan] },
  },
  {
    files: ['app/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...webBans, ...clockBans] },
  },
  {
    files: ['{components,hooks,store}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        ...webBans,
        ...clockBans,
        fetchInEffectBan,
        fetchAroundEffectBan,
        defaultExportBan,
      ],
    },
  },
  {
    files: ['e2e/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...webBans, ...stepBans, ...browserStepBans],
    },
  },
  {
    files: ['{app,components}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...globalBans,
        ...['setTimeout', 'setInterval'].map((name) => ({ name, message: TIMER })),
      ],
    },
  },
  {
    files: ['app/**/route.ts', 'app/**/route.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'Program', message: 'No route handlers: the browser calls the core itself.' },
      ],
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    ignores: [...GENERATED_UI, 'hooks/**', 'e2e/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react',
              importNames: ['useEffect', 'useLayoutEffect', 'useInsertionEffect'],
              message: EFFECT_MESSAGE,
            },
          ],
        },
      ],
    },
  },
  {
    files: ['store/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '/lib/api$',
              message: 'TanStack Query keeps what the core sent: a copy here goes stale.',
            },
          ],
        },
      ],
    },
  },
  {
    // Only the way it declares functions, types and imports is let through: anything else that is red
    // gets fixed in the file.
    files: GENERATED_UI,
    rules: {
      'func-style': 'off',
      'no-restricted-syntax': ['error', ...generatedUiBans],
      '@typescript-eslint/consistent-type-definitions': 'off',
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    ignores: [
      '{app,components,hooks,lib,store,e2e}/**',
      '{next,playwright}.config.ts',
      'eslint.rules.ts',
      'instrumentation.ts',
      'next-env.d.ts',
    ],
    rules: {
      'no-restricted-syntax': ['error', { selector: 'Program', message: FOLDER_MESSAGE }],
    },
  },
  {
    plugins: { boundaries },
    settings: {
      'boundaries/elements': [
        { type: 'app', pattern: 'app', partialMatch: false },
        // Order matters: the first match claims the file.
        { type: 'ui', pattern: 'components/ui', partialMatch: false },
        { type: 'components', pattern: 'components', partialMatch: false },
        { type: 'hooks', pattern: 'hooks', partialMatch: false },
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
                  { element: { type: 'ui' } },
                  { element: { type: 'components' } },
                  { element: { type: 'hooks' } },
                  { element: { type: 'lib' } },
                  { element: { type: 'store' } },
                ],
              },
            },
            {
              from: { element: { type: 'components' } },
              allow: {
                to: [
                  { element: { type: 'ui' } },
                  { element: { type: 'hooks' } },
                  { element: { type: 'lib' } },
                  { element: { type: 'store' } },
                ],
              },
            },
            {
              from: { element: { type: 'ui' } },
              allow: { to: [{ element: { type: 'hooks' } }, { element: { type: 'lib' } }] },
            },
            {
              from: { element: { type: 'hooks' } },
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

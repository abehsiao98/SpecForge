import type { ModuleDefinition } from '../registry.ts'

// The OpenAPI contract: its first files, its lint and rules, and the TypeScript types and Zod schemas
// generated from it (packages/contracts).
export default {
  slot: 'packages/contracts',
  fills: {
    CATALOG: `"@redocly/cli": 2.99.0
zod: 4.6.7
"@hey-api/openapi-ts": 0.99.0
"@tanstack/react-query": 5.109.0`,
    OVERRIDES: `"cross-spawn@>=7.0.0 <7.1.1": 7.1.2 # 來自 @hey-api/openapi-ts
"js-yaml@>=4.0.0 <4.3.3": 4.3.3 # 來自 @hey-api/openapi-ts
"semver@>=7.0.0 <7.8.6": 7.8.6 # 來自 @hey-api/openapi-ts`,
  },
  // The checks read the contract's generated code: regenerate it before they run.
  verify: [{ run: 'just lint-contracts' }, { run: 'just generate' }],
  // Its rules (tools/contract-rules.ts) are protected with the rest of tools/.
  protected: [
    'redocly.yaml',
    '.redocly.lint-ignore.yaml',
    // How the contract becomes the TypeScript types and Zod schemas every end reads.
    'packages/contracts/openapi-ts.config.ts',
    'packages/contracts/operations.ts',
  ],
  // Redocly's --generate-ignore-file writes .redocly.lint-ignore.yaml.
  protectedCommands: ['*--generate-ignore-file*'],
  ignore: ['packages/contracts/generated', 'packages/contracts/dist'],
  languages: ['typescript'],
  toolchain: [
    '| 契約 codegen（TS） | `@hey-api/openapi-ts`（`packages/contracts`） | 由 `specs/truth/contracts/openapi.yaml` 生成 TS 型別、client 與 Zod schema，供用 TS 寫的各端共用 |',
  ],
} satisfies ModuleDefinition

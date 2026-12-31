import type { ModuleDefinition } from '../../registry.ts'

// The OpenAPI contract: its skeleton, its lint and rules, and the TypeScript types and Zod schemas
// generated from it (packages/contracts).
export default {
  fills: {
    CATALOG: `"@redocly/cli": 2.94.0
zod: 4.6.7
"@hey-api/openapi-ts": 0.99.0
"@tanstack/react-query": 5.108.7`,
  },
  // The checks read the contract's generated code: regenerate it before they run.
  verify: [{ run: 'just lint-contracts' }, { run: 'just generate' }],
  // Its rules (tools/contract-rules.ts) are protected with the rest of tools/.
  protected: [
    'redocly.yaml',
    '.redocly.lint-ignore.yaml',
    // How the contract becomes the TypeScript types and Zod schemas every end reads.
    'packages/contracts/openapi-ts.config.ts',
  ],
  // Redocly's --generate-ignore-file writes .redocly.lint-ignore.yaml.
  protectedCommands: ['*--generate-ignore-file*'],
  ignore: ['packages/contracts/generated', 'packages/contracts/dist'],
  languages: ['typescript'],
  toolchain: [
    '| 契約 codegen（TS） | `@hey-api/openapi-ts`（`packages/contracts`） | 由 `specs/truth/contracts/openapi.yaml` 生成 TS 型別、client 與 Zod schema，供用 TS 寫的各端共用 |',
  ],
} satisfies ModuleDefinition

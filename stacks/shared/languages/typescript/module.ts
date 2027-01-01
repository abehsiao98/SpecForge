import type { ModuleDefinition } from '../../../registry.ts'

// How TypeScript is written, whichever stack: Biome's rules (the root biome.json, which each end's
// extends), the shared ESLint rules and tsconfig, and the helpers the norms use (packages/shared).
export default {
  fills: {
    CATALOG: `# typescript-eslint 8 的 peer 範圍只到 typescript <6.1：升 TS 7 要等 typescript-eslint 支援。
typescript: 6.0.3
typescript-eslint: 8.79.0
eslint: 10.17.0
eslint-plugin-boundaries: 7.4.5
# eslint-plugin-boundaries 靠它解析 TS import；少了它，分層檢查會靜默通過。
eslint-import-resolver-typescript: 4.4.6
"@biomejs/biome": 2.6.12
knip: 6.59.0
"@types/node": 26.6.12`,
    ALLOW_BUILDS: '"@biomejs/biome": false',
  },
  verify: [{ run: 'pnpm -C packages/shared lint' }, { run: 'pnpm -C packages/shared typecheck' }],
  protected: [
    'packages/eslint-config/**',
    'packages/tsconfig/**',
    'packages/shared/eslint.rules.ts',
    // At any depth: ESLint uses the config nearest to each file, so a new one would override these.
    '**/eslint.config.*',
    // What ESLint's --suppress-all and --suppress-rule write, and then apply on every run.
    '**/eslint-suppressions.json',
    '**/biome.json',
    '**/biome.jsonc',
    '**/.biome.json',
    '**/.biome.jsonc',
    '**/tsconfig*.json',
    '**/knip.*',
    '**/.knip.*',
  ],
  // ESLint's suppress flags write eslint-suppressions.json, or the file --suppressions-location names.
  protectedCommands: ['*--suppress-all*', '*--suppress-rule*', '*--suppressions-location*'],
  toolchain: [
    '| 共用套件 | `packages/shared` | Result、assert、ValueOf 等跨 app 的非契約型別與工具 |',
    '| TypeScript | `TypeScript` strict | 共用 `packages/tsconfig` 嚴格設定 |',
  ],
} satisfies ModuleDefinition

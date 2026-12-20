import type { FrameDefinition } from '../registry.ts'
import { docker } from './docker.ts'
import { npm } from './npm.ts'

export default {
  tools: [
    {
      id: 'node',
      label: 'Node.js',
      min: '26.0.0',
      probe: 'node --version',
      install: '`fnm install 26`，或從 https://nodejs.org/ 下載',
      purpose: 'TS 工具鏈與 Node 系 stack 的執行環境',
    },
    {
      id: 'pnpm',
      label: 'pnpm',
      // From 11.0 pnpm honours a version range in devEngines.packageManager and switches to it.
      min: '11.0.0',
      probe: 'pnpm --version',
      install: '`npm install -g pnpm`',
      purpose: 'workspace 與套件管理（專案用的版本寫在 package.json 的 devEngines，pnpm 會自動切換）',
    },
    {
      id: 'docker',
      label: 'Docker',
      probe: 'docker info --format "{{.ServerVersion}}"',
      install: 'Docker Desktop：https://www.docker.com/products/docker-desktop/（裝好後要先啟動）',
      purpose: '測試與開發用的 PostgreSQL',
    },
    {
      id: 'git',
      label: 'Git',
      min: '2.0.0',
      probe: 'git --version',
      install: 'https://git-scm.com/downloads',
      purpose: '版本控制',
    },
    {
      id: 'just',
      label: 'just',
      // `just dev` starts the dev servers together with [parallel], from just 1.42.
      min: '1.42.0',
      probe: 'just --version',
      install: '`winget install Casey.Just`（Windows）、`brew install just`（macOS），或見 https://just.systems/',
      purpose: '專案指令入口（例如 `just check`）',
    },
  ],
  packages: [npm, docker],
  fills: ['CATALOG', 'ALLOW_BUILDS'],
  // pnpm install also generates the contract's code: the root package.json's postinstall.
  install: ['pnpm install'],
  // The checks read the contract's generated code: regenerate it in case the hook didn't run.
  verify: [{ run: 'just lint-contracts' }, { run: 'just generate' }],
  // Every end's npm packages, the whole workspace's lockfile.
  audit: ['pnpm audit'],
  // The guards every stack is held to: baseline features, lint and type settings, versions, the
  // checks themselves and Claude Code's own settings and rules.
  protected: [
    '.claude/**',
    'specs/baseline/**',
    'packages/eslint-config/**',
    'packages/tsconfig/**',
    // How the contract becomes the TypeScript types and Zod schemas every end reads.
    'packages/contracts/openapi-ts.config.ts',
    // Every manifest: a dependency written into one by hand would skip the package-command prompt.
    '**/package.json',
    'pnpm-workspace.yaml',
    'justfile',
    // The migration report and the rules init wrote for it.
    'tools/**',
    'compose.yaml',
    'redocly.yaml',
    '.redocly.lint-ignore.yaml',
    // At any depth: ESLint uses the config nearest to each file, so a new one would override these.
    '**/eslint.config.*',
    // What ESLint's --suppress-all and --suppress-rule write, and then apply on every run.
    '**/eslint-suppressions.json',
    '**/biome.json',
    '**/biome.jsonc',
    '**/.biome.json',
    '**/.biome.jsonc',
    '**/tsconfig*.json',
  ],
  // `pnpm*` also matches the filtered forms. A rule whose only wildcard is a trailing ` *` matches
  // the bare command too, so with two a plain `pnpm install` or `pnpm i` runs unasked. self-update
  // rewrites the pnpm pin in package.json; audit --fix writes overrides.
  packageCommands: [
    'pnpm* add *',
    'pnpm* install *',
    'pnpm* i *',
    'pnpm* up*',
    'pnpm self-update*',
    'pnpm* audit *--fix*',
    'npm install*',
    'npm i *',
  ],
  // Redocly's --generate-ignore-file writes .redocly.lint-ignore.yaml; ESLint's suppress flags write
  // eslint-suppressions.json, or the file --suppressions-location names.
  protectedCommands: ['*--generate-ignore-file*', '*--suppress-all*', '*--suppress-rule*', '*--suppressions-location*'],
  ignore: ['node_modules', 'packages/contracts/generated', 'packages/contracts/dist'],
} satisfies FrameDefinition

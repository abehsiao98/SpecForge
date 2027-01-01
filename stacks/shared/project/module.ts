import type { ModuleDefinition } from '../../registry.ts'
import { npm } from './npm.ts'

// The monorepo itself: the pnpm workspace and its version list, the justfile, git's settings and the
// folder for the project's own rules (.claude/constitution/).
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
  packages: [npm],
  // pnpm-workspace.yaml's catalog, allowBuilds and overrides: each module and stack adds its own packages.
  placeholders: ['CATALOG', 'ALLOW_BUILDS', 'OVERRIDES'],
  // pnpm install also generates the contract's code: the root package.json's postinstall.
  install: ['pnpm install'],
  // Every end's npm packages, the whole workspace's lockfile.
  audit: ['pnpm audit'],
  // Claude Code's own settings and rules, the checks themselves (the justfile and the scripts of
  // tools/, whichever module brings them) and the version list. Every manifest: a dependency written
  // into one by hand would skip the package-command prompt.
  protected: ['.claude/**', 'justfile', 'tools/**', '**/package.json', 'pnpm-workspace.yaml'],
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
  ignore: ['node_modules'],
} satisfies ModuleDefinition

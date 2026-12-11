# nextjs-web Placeholder Variables

> `/specforge:init` Step 3 讀取此檔，逐一解析所有 placeholder。
> web package 名稱固定為 `web`（`pnpm --filter web ...`），不另設 placeholder。

## 使用者輸入（由專案名稱衍生）

| Placeholder | 說明 | 範例 |
|:---|:---|:---|
| `{{PROJECT_NAME}}` | 專案名稱（kebab-case），workspace 套件 scope（`@{{PROJECT_NAME}}/shared`）由此衍生 | `my-shop` |
| `{{PROJECT_TITLE}}` | 頁面標題 | `My Shop` |
| `{{PROJECT_DESCRIPTION}}` | meta description | `My Shop Platform` |

## 版本解析（`npm view <pkg>@<major> version`）

| Placeholder | 指令 |
|:---|:---|
| `{{NEXT_VERSION}}` | `npm view next@16 version` |
| `{{REACT_VERSION}}` | `npm view react@19 version` |
| `{{TYPES_REACT_VERSION}}` | `npm view @types/react@19 version` |
| `{{TYPES_REACT_DOM_VERSION}}` | `npm view @types/react-dom@19 version`（與 `@types/react` 各自發版，不可共用版號） |
| `{{PLAYWRIGHT_VERSION}}` | `npm view @playwright/test@1 version` |
| `{{PLAYWRIGHT_BDD_VERSION}}` | `npm view playwright-bdd version`（確認其 peer `@playwright/test` 範圍涵蓋上一列版本） |
| `{{ZUSTAND_VERSION}}` | `npm view zustand@5 version` |
| `{{ZOD_VERSION}}` | `npm view zod@4 version` |
| `{{SERVER_ONLY_VERSION}}` | `npm view server-only version` |
| `{{OPENAPI_TS_VERSION}}` | `npm view @hey-api/openapi-ts version`（供 frame `packages/contracts` 的契約 client 生成使用，web 消費其產物） |
| `{{BIOME_VERSION}}` | `npm view @biomejs/biome@2 version` |
| `{{TYPESCRIPT_VERSION}}` | `npm view typescript@6.0 version` |
| `{{ESLINT_VERSION}}` | `npm view eslint@10 version` |
| `{{ESLINT_BOUNDARIES_VERSION}}` | `npm view eslint-plugin-boundaries@7 version` |
| `{{ESLINT_IMPORT_RESOLVER_TS_VERSION}}` | `npm view eslint-import-resolver-typescript@4 version`（boundaries 靠它解 TS import，缺了分層檢查會靜默失效） |
| `{{TYPES_NODE_VERSION}}` | `npm view @types/node@26 version` |
| `{{TYPESCRIPT_ESLINT_VERSION}}` | `npm view typescript-eslint@8 version`（供 `packages/eslint-config` 使用） |

> 版本一律寫成精確版號（不加 `^`、`~`）。`@hey-api/openapi-ts` 為 pre-v1，尤其不可浮動。

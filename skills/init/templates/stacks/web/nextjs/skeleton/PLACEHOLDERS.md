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

> 共用 TS 工具鏈（TypeScript、typescript-eslint、ESLint、eslint-plugin-boundaries、eslint-import-resolver-typescript、Biome、`@types/node`、Zod、`@hey-api/openapi-ts`）的版本見 frame 的 `PLACEHOLDERS.md`；下表只列 web 專屬的。

| Placeholder | 指令 |
|:---|:---|
| `{{NEXT_VERSION}}` | `npm view next@16 version` |
| `{{REACT_VERSION}}` | `npm view react@19 version` |
| `{{TYPES_REACT_VERSION}}` | `npm view @types/react@19 version` |
| `{{TYPES_REACT_DOM_VERSION}}` | `npm view @types/react-dom@19 version`（與 `@types/react` 各自發版，不可共用版號） |
| `{{PLAYWRIGHT_VERSION}}` | `npm view @playwright/test@1 version` |
| `{{PLAYWRIGHT_BDD_VERSION}}` | `npm view playwright-bdd version`（確認其 peer `@playwright/test` 範圍涵蓋上一列版本） |
| `{{ZUSTAND_VERSION}}` | `npm view zustand@5 version` |
| `{{SERVER_ONLY_VERSION}}` | `npm view server-only version` |

> 版本一律寫成精確版號（不加 `^`、`~`）。

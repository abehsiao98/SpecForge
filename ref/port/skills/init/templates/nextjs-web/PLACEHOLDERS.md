# nextjs-web Placeholder Variables

> `/init` Step 4.4 讀取此檔，逐一解析所有 placeholder。

## 使用者輸入

| Placeholder | 說明 | 範例 |
|:---|:---|:---|
| `{{PROJECT_NAME}}` | 專案名稱（kebab-case），跨 boundary 共用——JWT issuer/audience 由此衍生 | `ica` |
| `{{PROJECT_PACKAGE_NAME}}` | npm package name | `@{{PROJECT_NAME}}/nextjs-web` |
| `{{PROJECT_TITLE}}` | 頁面標題 | `ICA` |
| `{{PROJECT_DESCRIPTION}}` | meta description | `ICA Platform` |

## 版本解析（`npm view <pkg>@<major> version`）

| Placeholder | 指令 |
|:---|:---|
| `{{NEXT_VERSION}}` | `npm view next@16 version` |
| `{{REACT_VERSION}}` | `npm view react@19 version` |
| `{{TYPES_REACT_VERSION}}` | `npm view @types/react@19 version` |
| `{{CLIENT_NEXT_VERSION}}` | `npm view @hey-api/client-next version` |
| `{{STORYBOOK_VERSION}}` | `npm view storybook@10 version` |
| `{{PLAYWRIGHT_VERSION}}` | `npm view @playwright/test@1 version` |
| `{{MSW_VERSION}}` | `npm view msw@2 version` |
| `{{ZUSTAND_VERSION}}` | `npm view zustand@5 version` |
| `{{ZOD_VERSION}}` | `npm view zod@4 version` |
| `{{JOSE_VERSION}}` | `npm view jose@6 version` |
| `{{SERVER_ONLY_VERSION}}` | `npm view server-only version` |
| `{{CUCUMBER_VERSION}}` | `npm view @cucumber/cucumber@13 version` |
| `{{OPENAPI_TS_VERSION}}` | `npm view @hey-api/openapi-ts version` |
| `{{BIOME_VERSION}}` | `npm view @biomejs/biome@1 version` |
| `{{TSX_VERSION}}` | `npm view tsx@4 version` |
| `{{TYPESCRIPT_VERSION}}` | `npm view typescript@5 version` |
| `{{ESLINT_VERSION}}` | `npm view eslint@9 version` |
| `{{ESLINT_BOUNDARIES_VERSION}}` | `npm view eslint-plugin-boundaries@6 version` |
| `{{TYPES_NODE_VERSION}}` | `npm view @types/node@22 version` |

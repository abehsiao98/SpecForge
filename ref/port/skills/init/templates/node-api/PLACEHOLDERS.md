# node-api Placeholder Variables

> `/init` Step 4.4 讀取此檔，逐一解析所有 placeholder。

## 使用者輸入

| Placeholder | 說明 | 範例 |
|:---|:---|:---|
| `{{PROJECT_NAME}}` | 專案名稱（kebab-case），跨 boundary 共用——JWT issuer/audience 由此衍生 | `ica` |
| `{{PROJECT_PACKAGE_NAME}}` | npm package name | `@{{PROJECT_NAME}}/node-api` |
| `{{PROJECT_DB_NAME}}` | Testcontainers 建立的資料庫名稱 | `ica_test` |

## 版本解析（`npm view <pkg>@<major> version`）

| Placeholder | 指令 |
|:---|:---|
| `{{HONO_VERSION}}` | `npm view hono@4 version` |
| `{{HONO_NODE_SERVER_VERSION}}` | `npm view @hono/node-server@2 version` |
| `{{HONO_ZOD_VALIDATOR_VERSION}}` | `npm view @hono/zod-validator version` |
| `{{ZOD_VERSION}}` | `npm view zod@4 version` |
| `{{PRISMA_VERSION}}` | `npm view prisma@6 version` |
| `{{JOSE_VERSION}}` | `npm view jose@6 version` |
| `{{ARGON2_VERSION}}` | `npm view @node-rs/argon2@2 version` |
| `{{UUID_VERSION}}` | `npm view uuid@11 version` |
| `{{PINO_VERSION}}` | `npm view pino@9 version` |
| `{{CUCUMBER_VERSION}}` | `npm view @cucumber/cucumber@13 version` |
| `{{TESTCONTAINERS_VERSION}}` | `npm view testcontainers@12 version` |
| `{{OPENAPI_TS_VERSION}}` | `npm view @hey-api/openapi-ts version` |
| `{{BIOME_VERSION}}` | `npm view @biomejs/biome@1 version` |
| `{{TSX_VERSION}}` | `npm view tsx@4 version` |
| `{{TYPESCRIPT_VERSION}}` | `npm view typescript@5 version` |
| `{{ESLINT_VERSION}}` | `npm view eslint@9 version` |
| `{{ESLINT_BOUNDARIES_VERSION}}` | `npm view eslint-plugin-boundaries@6 version` |
| `{{TYPES_NODE_VERSION}}` | `npm view @types/node@22 version` |

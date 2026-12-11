# 外殼（frame）Placeholder Variables

> `/specforge:init` Step 3 讀取此檔（連同所選各 stack 的 `PLACEHOLDERS.md`），逐一解析所有 placeholder；用完即刪。
> 這裡放外殼（`packages/*`、根目錄檔）用到的值，以及 Node 系 stack 共用的 TS 工具鏈版本：同一份來源，各 stack 不各自宣告，版本才不會漂。各 stack 的 `PLACEHOLDERS.md` 只列自己專屬的。

## 使用者輸入（由專案名稱衍生）

| Placeholder | 說明 | 範例 |
|:---|:---|:---|
| `{{PROJECT_NAME}}` | 專案名稱（kebab-case），workspace 套件 scope（`@{{PROJECT_NAME}}/shared`）由此衍生 | `my-shop` |
| `{{PROJECT_TITLE}}` | 專案標題（justfile 標頭、OpenAPI `info.title`） | `My Shop` |

## 版本解析（`npm view <pkg>@<major> version`）

| Placeholder | 指令 |
|:---|:---|
| `{{TYPESCRIPT_VERSION}}` | `npm view typescript@6.0 version` |
| `{{TYPESCRIPT_ESLINT_VERSION}}` | `npm view typescript-eslint@8 version`（供 `packages/eslint-config` 使用） |
| `{{ESLINT_VERSION}}` | `npm view eslint@10 version` |
| `{{ESLINT_BOUNDARIES_VERSION}}` | `npm view eslint-plugin-boundaries@7 version` |
| `{{ESLINT_IMPORT_RESOLVER_TS_VERSION}}` | `npm view eslint-import-resolver-typescript@4 version`（boundaries 靠它解 TS import，缺了分層檢查會靜默失效） |
| `{{BIOME_VERSION}}` | `npm view @biomejs/biome@2 version` |
| `{{TYPES_NODE_VERSION}}` | `npm view @types/node@26 version` |
| `{{ZOD_VERSION}}` | `npm view zod@4 version` |
| `{{OPENAPI_TS_VERSION}}` | `npm view @hey-api/openapi-ts version`（frame `packages/contracts` 的契約生成） |

> 版本一律寫成精確版號（不加 `^`、`~`）。`@hey-api/openapi-ts` 為 pre-v1，尤其不可浮動。

## 組合類（不在此解析）

`justfile` 的 `{{TEST_RECIPES}}` 由 init Step 3 依所選 stack profile 的 `test_command` 產生（見 `skills/init/SKILL.md`）。

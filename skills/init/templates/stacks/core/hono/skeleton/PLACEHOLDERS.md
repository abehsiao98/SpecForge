# core-hono Placeholder Variables

> `/specforge:init` Step 3 讀取此檔，逐一解析所有 placeholder。
> core package 名稱固定為 `core`（`pnpm --filter core ...`），不另設 placeholder。

## 使用者輸入（由專案名稱衍生）

| Placeholder | 說明 | 範例 |
|:---|:---|:---|
| `{{PROJECT_NAME}}` | 專案名稱（kebab-case），workspace 套件 scope（`@{{PROJECT_NAME}}/contracts`）由此衍生 | `my-shop` |
| `{{PROJECT_DB_NAME}}` | 開發用資料庫名稱（snake_case + `_dev`），用在 dev 預設連線字串 | `my_shop_dev` |

## 版本解析（`npm view <pkg>@<major> version`）

> 共用 TS 工具鏈（TypeScript、ESLint、eslint-plugin-boundaries、eslint-import-resolver-typescript、Biome、`@types/node`）與 Zod 的版本見 frame 的 `PLACEHOLDERS.md`；下表只列 Hono core 專屬的。

| Placeholder | 指令 |
|:---|:---|
| `{{HONO_VERSION}}` | `npm view hono@4 version`（停在 4：`hono-rate-limiter` 0.5 的 peer 是 `hono ^4`） |
| `{{HONO_NODE_SERVER_VERSION}}` | `npm view @hono/node-server@2 version` |
| `{{HONO_STANDARD_VALIDATOR_VERSION}}` | `npm view @hono/standard-validator@0.4 version` |
| `{{HONO_RATE_LIMITER_VERSION}}` | `npm view hono-rate-limiter@0.5 version` |
| `{{DRIZZLE_ORM_VERSION}}` | `npm view drizzle-orm@0.45 version` |
| `{{DRIZZLE_KIT_VERSION}}` | `npm view drizzle-kit@0.31 version` |
| `{{PG_VERSION}}` | `npm view pg@8 version` |
| `{{TYPES_PG_VERSION}}` | `npm view @types/pg@8 version` |
| `{{CUCUMBER_VERSION}}` | `npm view @cucumber/cucumber@13 version` |
| `{{TESTCONTAINERS_NODE_VERSION}}` | `npm view @testcontainers/postgresql@12 version` |

> 版本一律寫成精確版號（不加 `^`、`~`）。pre-1.0 套件（`@hono/standard-validator`、`hono-rate-limiter`、`drizzle-orm`、`drizzle-kit`）只取上表的 minor 線，不可浮動。
> drizzle-orm 與 drizzle-kit 必須相容：drizzle-kit 沒有宣告 `peerDependencies`，所以兩者都取上表 minor 線的最新版（同一團隊同步發行）；不相容時 `drizzle-kit push` 會失敗，Verify 會攔下。

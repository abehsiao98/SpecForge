---
end: core
id: hono
title: "Hono on Node 26 (cucumber-js)"
slot: services/core
bdd_runner: cucumber-js
prereqs: [docker, node>=26, pnpm]
summary: "TypeScript / Node 26；core 與 web 同一套工具鏈、共用契約型別與 Zod；不需 .NET SDK"
test_command: pnpm --filter core test:bdd
---

# core / hono

## Run（聚焦）
`pnpm --filter core test:bdd`（justfile：`just test-core`）→ cucumber 報 `N scenarios (N passed)`（N≥1）。聚焦時在 `services/core` 下執行 `pnpm exec cucumber-js …`（或在根目錄用 `pnpm --filter core exec cucumber-js …`），路徑相對於 `services/core`：模組＝`-p focus <該模組的 features 目錄>`（例：`-p focus ../../specs/truth/features/core/<模組>/`）、單一 feature＝`-p focus <檔案路徑>`、單一 scenario＝`--name "<名稱>"`。

## DB / 容器
`tests/support/hooks.ts`：`BeforeAll` 以 Testcontainers 啟動 `postgres:17`（需 Docker 運行），以 `drizzle-kit push` 依 `src/infrastructure/db/schema/` 的 TS schema 建表；每個 scenario 前清空 public schema 的所有資料表、建一個新的 app，以 `app.request()` 在程式內打 API；`AfterAll` 關連線池、停 container。

## DSL → step 綁法
Gherkin 步驟綁在 `tests/steps/**/*.ts` 的 cucumber step definitions，寫成 `function (this: AppWorld) { … }`（arrow function 拿不到 World）：用 `this.app.request()` 發請求，用 `this.db`（Drizzle）驗 DB 權威狀態。World 欄位先以 `assert.ok(…)`（`node:assert/strict`）確認存在再用。

## Smoke（scenario≥1）
`tests/smoke/` 兩份 feature，與 .NET 的 `Tests/Smoke/` 逐字相同（registry 檢查），步驟在同名的 `.steps.ts`，共 6 個 scenario：
- `health.feature`：GET `/health` → 200、body 含 `ok`。
- `security-baseline.feature`：Tier 1（security.md §0）：成功與錯誤回應都帶安全標頭、未知路由回 ProblemDetails、CORS 只給允許的來源。不得為了過測試而修改（security.md G-8）。

## Feature 接線與地雷
- `cucumber.json` 的 default profile 以 `paths` 連入 `../../specs/truth/features/core/**/*.feature`（路徑相對於 init 後的 `services/core/`）與 `tests/smoke/**/*.feature`，並以 `import` 載入 `tests/**/*.ts`。`focus` profile 不含 `paths`，只跑命令列給的路徑。
- Node 26 直接執行 `.ts`（type stripping，沒有建置步驟）：只能用可抹除的語法（`enum`、`namespace`、parameter properties 在 typecheck 就失敗：`erasableSyntaxOnly`）；相對 import 要寫 `.ts` 副檔名；只當型別用的 import 寫 `import type`。
- 契約（`specs/truth/contracts/openapi.yaml`）改了要先 `just generate`（重新生成並編譯 `packages/contracts`），core 才拿得到新的型別與 Zod schema。

## 版本 placeholder
見 `skeleton/PLACEHOLDERS.md`。

## Install

無（`pnpm install` 已裝好 core；`postgres:17` image 在第一次測試時拉取）。

## Verify

```
pnpm --filter core lint
pnpm --filter core typecheck
pnpm --filter core test:bdd
```

通過條件：lint、typecheck 結束碼 0；cucumber 輸出 `N scenarios (N passed)`（N≥1），沒有 failed、undefined。需 Docker 在跑。

## techstack 片段

### 三個基礎問題

- BDD：核心 `core`：**cucumber-js**（Node 直接執行 TS + Testcontainers）
- 端：**`core`**（`services/core`）
- 驗收 feature：`specs/truth/features/core/` 由後端 cucumber-js 執行

### 後端（`services/core`）

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 架構 | Vertical Slice Architecture | 依功能切片，切片只依賴共用層與契約生成物；路由由 `src/features/<Feature>/<Action>/route.ts` 自動註冊 |
| 執行環境 | `Hono` on `Node 26`（直接執行 TS、`@hono/node-server`） | 後端執行環境與路由 |
| Request 驗證 | `@hono/standard-validator` + `packages/contracts` 生成的 Zod | API 邊界的格式與必填驗證 |
| 錯誤格式 | ProblemDetails（RFC 9457） | 領域錯誤 union 與 `onError`／`notFound` 轉成標準錯誤回應 |
| 限流 | 骨架內建（`infrastructure/http/rate-limit.ts`） | 全域固定時間窗（單一實例、in-process） |
| 日誌 | `console` | 未預期錯誤寫到標準錯誤輸出 |

### 資料

| 主鍵產生 | `randomUUIDv7()`（`node:crypto`，Node 26 內建） | UUID v7，應用層產生 |
| ORM | `Drizzle ORM` + `pg`（`drizzle-kit`） | 資料存取與 schema |

### 測試與驗證

| 後端 BDD techstack | `cucumber-js` + `@testcontainers/postgresql` + `app.request()` | 後端 E2E：跑 `specs/truth/features/core/` Gherkin，程式內打 API 並驗 DB 權威狀態 |
| 架構守門（後端） | `eslint-plugin-boundaries` | VSA 切片隔離 |
| Lint / Format（後端） | `ESLint` + `Biome` | 程式碼規則與排版 |

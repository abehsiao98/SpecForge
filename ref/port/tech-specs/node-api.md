# 後端技術規格：Node.js（Hono）

> 本文件是 `apps/backend/node-api` 的技術細節與資料夾結構。
> 此後端與 `apps/backend/dotnet-api` 互斥，同一時間只有一個處於啟動狀態。

---

## 技術棧

| 類別 | 選型 | 版本約束 |
| :--- | :--- | :---: |
| Node.js | **v24 LTS（Krypton）** | 24.x |
| Framework | **Hono** | 4.x |
| Architecture | **Vertical Slice Architecture** | — |
| Validation / Schema | **Zod（v4）**——頂層 API：`z.email()`、`z.uuid()` | 4.x |
| OpenAPI Codegen | **@hey-api/openapi-ts**——plugin `'zod'`（內建，非獨立套件）；精確版號 | 0.9x |
| Route Validation | **@hono/zod-validator** | 0.x |
| JWT 簽發 | **jose** | 6.x |
| JWT Validation | **hono/jwt**（Hono 內建）——自訂 middleware 做 cookie→header 正規化 | — |
| 密碼雜湊 | **@node-rs/argon2** | 2.x |
| CORS | **hono/cors**（Hono 內建） | — |
| ORM | **Prisma 6**（MSSQL）——**嚴禁升級至 Prisma 7** | **6.x** |
| UUID | **uuid**——`import { v7 as uuidv7 } from 'uuid'` | 11.x |
| DB（測試環境） | **@testcontainers/mssqlserver** | 12.x |
| Linter / Formatter | **Biome + ESLint**——Biome 排版、ESLint 架構糾察 | ESLint 9.x |
| Architecture Guard | **eslint-plugin-boundaries** | 6.x |
| Logging | **Pino** | 9.x |
| BDD Acceptance | **@cucumber/cucumber**——`requireModule: ['tsx']` | 13.x |
| TS Loader | **tsx** | 4.x |
| TypeScript | **typescript** | 5.x |

### 版本解析策略

Template code 中依賴版本使用 **placeholder**（如 `${HONO_VERSION}`），`/init` scaffold 時以 `npm view <pkg>@<major> version` 取得當下最新穩定 minor/patch 填入。Major 版本約束記錄於本表，template code 針對該 major 的 API 撰寫。

---

## 資料夾結構

```text
apps/backend/node-api/
├── .aibdd/
│   └── arguments.yml                    # specsRoot → packages/specs-truth/backend/
├── # ── Specs 集中於 packages/specs-truth/backend/，本目錄僅含原始碼 ──
├── src/
│   ├── features/
│   │   ├── auth/                        # Auth Slice
│   │   │   ├── register/
│   │   │   │   └── handler.ts
│   │   │   ├── login/
│   │   │   │   └── handler.ts
│   │   │   ├── repository.ts
│   │   │   └── router.ts
│   │   └── [feature-name]/              # 一般業務切片
│   │       ├── create-[name]/
│   │       │   └── handler.ts
│   │       └── get-[name]/
│   │           └── handler.ts
│   ├── generated/                       # @hey-api/openapi-ts 產出 — 禁止手動修改
│   │   └── zod.gen.ts                   # Zod 4 schemas（使用 z.email() / z.int() 等頂層 API）
│   ├── shared/
│   │   ├── middleware/
│   │   │   ├── auth.ts                  # 自訂雙模式 middleware：cookie→header 正規化 + hono/jwt 驗證
│   │   │   ├── cors.ts                  # CORS 設定
│   │   │   └── validation.ts            # jsonValidator：zValidator + ProblemDetails
│   │   └── db/
│   │       └── prisma.ts                # Prisma Client（lazy init，確保 Testcontainers 設定 DATABASE_URL 後才建立連線）
│   ├── app.ts                           # Hono instance + CORS + routes + onError
│   └── index.ts                         # Server entry（@hono/node-server）
├── prisma/
│   ├── schema.prisma                    # datasource sqlserver + url = env("DATABASE_URL")
│   └── migrations/
├── package.json                         # "type": "module"
├── biome.json
├── e2e/
│   ├── steps/                           # @cucumber/cucumber step definitions
│   └── support/
│       ├── hooks.ts                     # BeforeAll（Testcontainers）+ Before（truncate）
│       └── world.ts                     # Custom World（共享 lastResponse / lastBody 狀態）
├── openapi-ts.config.ts                 # plugins: ['zod']
├── cucumber.config.ts                   # requireModule: ['tsx']
├── eslint.config.js
└── tsconfig.json
```

### `openapi-ts.config.ts` 鐵板模板

> `plugins: ['zod']` 是內建 plugin 名稱（非獨立 npm 套件）；生成的 schema 使用 Zod 4 語法。

```ts
import { defineConfig } from '@hey-api/openapi-ts'

export default defineConfig({
  input: '../../../packages/contracts/openapi/service.api.yml',
  output: { path: 'src/generated/', clean: true },
  plugins: ['zod'],
})
```

### `cucumber.config.ts` 鐵板模板

> Node 24 已移除 `--loader` flag；使用 `requireModule: ['tsx']` 做 TS 轉譯。Cucumber 13 會提示建議改用 `require` key——可忽略，`import` key 在 ESM 下正常運作。

```ts
export default {
  paths: ['../../../packages/specs-truth/backend/packages/**/*.feature'],
  import: ['e2e/steps/**/*.ts', 'e2e/support/**/*.ts'],
  requireModule: ['tsx'],
  format: ['json:e2e/reports/cucumber-report.json'],
} as const
```

### Testcontainers 設定細節

**連線字串格式**：`@testcontainers/mssqlserver` 的 `getConnectionUri()` 回傳 ADO.NET 格式（`Server=localhost,PORT;...`），**Prisma 需要 `sqlserver://` URL 格式**。hooks.ts 必須手動建構：

```ts
const host = container.getHost()
const port = container.getPort()
const password = container.getPassword()
const databaseUrl = `sqlserver://${host}:${port};database=ica_test;user=sa;password=${password};encrypt=false;trustServerCertificate=true`
process.env.DATABASE_URL = databaseUrl
```

**Prisma Client lazy init**：ESM 模組在首次 import 時即執行，但 `DATABASE_URL` 要到 BeforeAll 才設定。`prisma.ts` 必須用 lazy initialization（Proxy 或 factory function），確保 PrismaClient 在連線字串可用後才建立。

**Schema 推送**：使用 `prisma db push --skip-generate`（開發階段直接同步 schema 到 DB，不建立 migration 檔）。正式 migration 在 HITL 審查後手動 `prisma migrate dev --create-only`。

**Custom World**：Cucumber step definitions 跨檔共享狀態（如 `lastResponse`）必須透過 World 物件，不可用 module-level 變數（不同 .steps.ts 的 module scope 互相隔離）。

---

### Slice 隔離規則

- 每個 Slice 資料夾只能 import `src/shared/` 與 `src/generated/`，**嚴禁跨 Slice 直接 import**
- 跨 Slice 通訊優先考慮非同步事件（Phase 2 引入）
- `src/generated/` 中的型別 / Zod schema 屬合約層（唯讀），不屬於任何 Slice
- `eslint-plugin-boundaries` 在 CI 強制這條規則

---

## 資安守護

> 跨 boundary 共用規範見 [security.md](./security.md)；以下為 node-api 特有實作。

### scaffold template 已內建

| 守護項 | 實作位置 | 說明 |
|:---|:---|:---|
| **安全標頭** | `app.ts` — `secureHeaders()` | Hono 內建，一行掛載全套標頭（X-Content-Type-Options、X-Frame-Options、Referrer-Policy 等） |
| **Body Size 限制** | `app.ts` — `bodyLimit()` | 限制請求 body 上限，預設 1MB，可透過 `MAX_BODY_SIZE` env 調整 |
| **JWT_SECRET fail-fast** | `config.ts` — `requireInProd()` | 模組載入時驗證，`NODE_ENV !== 'production'` 時 fallback |
| **CORS 收窄** | `cors.ts` | `allowHeaders` + `allowMethods` 白名單 + `maxAge: 86400` |
| **集中式 config** | `src/shared/config.ts` | 所有可調參數集中讀取 env var，啟動時 fail-fast |
| **速率限制 middleware** | `src/shared/middleware/rate-limit.ts` | Fixed window per-IP，含標準 `X-RateLimit-*` 標頭 + `Retry-After` |

### `/green` 產出時必須遵守

- Auth router **必須**掛載 `rateLimiter({ windowMs: config.rateLimit.auth.windowMs, limit: config.rateLimit.auth.limit })`
- `setCookie` 必須符合 security.md §2 Cookie 規範
- JWT 簽發必須寫入 `iss` + `aud` claims（對齊 `config.jwt.issuer` / `config.jwt.audience`）
- **禁止** `$queryRaw` / `$executeRaw`（security.md G-1）

### 可調環境變數

| 變數 | 預設值 | 說明 |
|:---|:---|:---|
| `JWT_SECRET` | dev fallback | 生產必設 |
| `JWT_ISSUER` | `{{PROJECT_NAME}}-api` | JWT `iss` claim |
| `JWT_AUDIENCE` | `{{PROJECT_NAME}}-client` | JWT `aud` claim |
| `CORS_ORIGIN` | `http://localhost:3000` | 允許的 origin |
| `AUTH_RATE_LIMIT_WINDOW_MS` | `60000` | 速率限制窗口（毫秒） |
| `AUTH_RATE_LIMIT_MAX` | `10` | 窗口內最大請求數 |
| `MAX_BODY_SIZE` | `1048576` | 請求 body 上限（bytes） |

---

## 技術風險

| 項目                   | 風險說明與緩解措施                                                                                                                                     |
| :--------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Prisma 7 升級陷阱**  | Prisma 7 移除了 `datasource url = env()` 語法，改用 `prisma.config.ts` + runtime adapter，是不相容的架構轉型。**本專案鎖定 Prisma 6.x**（`package.json` 精確版號 `6.19.x`）。Prisma 8 或 6.x EOL 時才評估遷移 |
| **Hono 生態成熟度**    | Hono 比 Fastify 年輕，部分企業級 plugin 需自行整合；使用前確認所需 middleware 有對應方案                                  |
| **@hey-api/openapi-ts 高頻破壞性更新** | pre-v1（0.9x.x），每個 minor 版本均可能含 breaking changes；**`package.json` 必須使用精確版號（不可用 `^`）**；plugin 名稱現為 `'zod'`（非舊版 `'@hey-api/plugin-zod'`，該套件已不存在） |
| **Zod v3→v4 語法差異** | AI 訓練資料可能含 Zod v3 語法（`z.string().email()`）；v4 應使用頂層 API（`z.email()`、`z.uuid()`、`z.int()`）；`@hey-api/openapi-ts` 生成的 schema 已使用 v4 語法 |
| **Testcontainers 連線字串格式** | `getConnectionUri()` 回傳 ADO.NET 格式，Prisma 需要 `sqlserver://` URL——必須在 hooks.ts 手動建構（見上方範例） |
| **Cucumber 13 + Node 24 loader 變更** | Node 24 移除 `--loader` flag，改用 `--import`；Cucumber 13 透過 `requireModule: ['tsx']` 配合。`loader` key 已無法使用 |
| **ESM 模組載入時機 vs 環境變數** | `DATABASE_URL` 在 BeforeAll 才設定，但 ESM import 是靜態的。PrismaClient 必須 lazy init，否則在 import 階段就嘗試連線（此時無 URL）並 crash |
| **Cucumber World 狀態隔離** | 不同 `.steps.ts` 檔的 module-level 變數互相隔離；跨檔共享狀態（`lastResponse`）必須用 Custom World + `this` 存取，不可用 `let` 模組變數 |
| **Prisma Schema 審查** | AI 產出的 `id` 欄位常預設 `@default(uuid())`（UUID v4），需人工移除——UUID v7 在 handler 層以 `uuidv7()` 傳入 |
| **testcontainers v12 Wait Strategy** | 若 MSSQL image 未來內建 healthcheck，wait strategy 會自動改用 healthcheck；建議明確鏈接 `.withWaitStrategy(Wait.forListeningPorts())` |

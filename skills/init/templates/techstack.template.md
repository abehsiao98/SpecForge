# Phase 0 技術堆疊總結：{{PROJECT_TITLE}}

> 本檔是 `specs/truth/techstack.md` 的初始內容，由 `/specforge:init` 寫入；之後只由 `technical-research` 依需求增修。

## 三個基礎問題的答案（init 已回答，下游 skill 不再逐題必問）

| 問題 | 答案 |
| --- | --- |
| 各端 BDD techstack | 核心 `core`：**Reqnroll**（xUnit + WebApplicationFactory）；web：**playwright-bdd** |
| 測試策略 | **E2E**（各端都是，未經使用者改判前不變） |
| 系統有哪些端 | **`core`**（`services/core`）+ **`web`**（`apps/web`） |

驗收 feature 的歸屬：`specs/truth/features/core/` 由後端 Reqnroll 執行，`specs/truth/features/web/` 由 web playwright-bdd 執行。

## 技術堆疊總覽

### 前端（`apps/web`）

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| Web 框架 | `Next.js 16`（App Router） | 需要 SEO 的 webapp |
| UI | `Tailwind CSS 4` + `shadcn/ui` | 樣式與元件；由 `/build` 按功能安裝 |
| Client 狀態 | `Zustand 5` | client 端 UI 狀態 |
| 伺服器資料 | `TanStack Query 5` | Client Component 的資料抓取與快取；由 `/build` 按功能安裝 |
| API client | `@hey-api/openapi-ts`（client plugin：`@hey-api/client-fetch`，內建） | 消費 `packages/contracts` 由 `specs/truth/contracts/openapi.yaml` 生成的型別安全 client（web／mobile 共用） |
| 呼叫後端 | `serverFetch` / `clientFetch`（`lib/`） | 禁止原生 `fetch()`；base URL 只來自 `NEXT_PUBLIC_API_BASE_URL` |

### 後端（`services/core`）

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 架構 | Vertical Slice Architecture | 依功能切片，切片只依賴共用層與 codegen 產物 |
| 執行環境 | `.NET 10` Minimal API | 後端執行環境與路由（`IEndpointModule` 自動註冊） |
| Request 驗證 | `NSwag` DTO（由契約生成）+ `AddValidation()` | API 邊界的格式與必填驗證 |
| 錯誤格式 | ProblemDetails（RFC 9457） | `AppExceptionHandler` 將領域例外轉成標準錯誤回應 |
| 日誌 | `ILogger` | 結構化日誌 |

本專案沒有驗證／授權（no auth）：沒有登入、token、密碼與路由保護。

### 資料

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 資料庫 | `PostgreSQL 17` | 系統權威狀態 |
| 主鍵 | UUID v7（`Guid.CreateVersion7()`，應用層產生） | 有序主鍵；DB 不設 default |
| ORM | `EF Core 10` + `Npgsql` | 資料存取與 entity configuration |

### 測試與驗證

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 後端 BDD techstack | `Reqnroll` + `xUnit` + `WebApplicationFactory` + `Testcontainers.PostgreSql` | 後端 E2E：跑 `specs/truth/features/core/` Gherkin，in-process 打 API 並驗 DB 權威狀態 |
| 前端 BDD techstack | `playwright-bdd`（`Playwright` + Gherkin） | web E2E：`bddgen` 由 `specs/truth/features/web/` Gherkin 產生測試後以 `playwright test` 執行，操作畫面並對到後端權威狀態 |
| 架構守門（後端） | `ArchUnitNET` | VSA 切片隔離 |
| 架構守門（web） | `eslint-plugin-boundaries` | 切片與層級隔離 |
| Lint / Format（後端） | Roslyn analyzers + `dotnet format`（SDK 內建） | 程式碼規則與排版 |
| Lint / Format（web） | `ESLint` + `Biome` | 型別安全規則與排版 |

### 共用與工具鏈

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| Monorepo | `pnpm` workspace（可選 `just`） | 套件管理與任務入口 |
| 共用套件 | `packages/shared` | Result、assert、ValueOf 等跨 app 的非契約型別與工具 |
| TypeScript | `TypeScript 6` strict | 共用 `packages/tsconfig` 嚴格設定 |
| 契約 codegen（TS） | `@hey-api/openapi-ts`（精確版號，`packages/contracts`） | 由 `specs/truth/contracts/openapi.yaml` 生成 TS client，web／mobile 消費 |
| 契約 codegen（後端） | `NSwag` | 由 `specs/truth/contracts/openapi.yaml` 生成 .NET DTO |

## 範圍外

### 非目標（不做）
- 驗證／授權（登入、token、密碼雜湊、路由保護）
- Desktop app
- PWA（Service Worker、離線快取）

### 已設計，之後引入
- 行動端 `apps/mobile`（Expo / React Native）
- 雙 BFF 分層：Next.js／Expo 的 API routes 作薄 BFF，核心業務與 DB 收斂於 `services/core`
- 核心換實作：`services/core` 可為 .NET Minimal API 或 Node Hono（init 目前固定 .NET；換實作時由契約＋Gherkin/DSL 重生，不做遷移）

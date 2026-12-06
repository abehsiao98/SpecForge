# Phase 0 技術堆疊總結：{{PROJECT_TITLE}}

## 技術堆疊總覽

### 前端

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| Web 框架 | `Next.js 16`（App Router） | `apps/web`：需要 SEO 的 webapp | <!-- nextjs-web -->
| UI | `Tailwind CSS 4` + `shadcn/ui` | 樣式與元件 | <!-- nextjs-web -->
| Client 狀態 | `Zustand 5` | client 端 UI 狀態 | <!-- nextjs-web -->
| 伺服器資料 | `TanStack Query 5` | Client Component 的資料抓取與快取 | <!-- nextjs-web -->
| API client | `@hey-api/openapi-ts` + `@hey-api/client-next` | 由 `specs/truth/contracts/openapi.yaml` 生成型別安全 client | <!-- nextjs-web -->
| 路由保護 | `jose` | middleware 驗證 JWT | <!-- nextjs-web -->
| 元件開發 | `Storybook 10` | 元件隔離開發與 a11y 檢查 | <!-- nextjs-web -->

### 後端

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 架構 | Vertical Slice Architecture | `apps/api` 依功能切片，切片只依賴共用層與 codegen 產物 |
| 執行環境 | `Node.js 24 LTS` | 後端執行環境 | <!-- node-api -->
| HTTP 框架 | `Hono 4` | API 路由、middleware 與 ProblemDetails 錯誤出口 | <!-- node-api -->
| Request 驗證 | `Zod 4`（由契約生成） | API 邊界的格式與必填驗證 | <!-- node-api -->
| 認證 | `jose`（JWT）+ httpOnly cookie | 簽發與驗證登入狀態 | <!-- node-api -->
| 密碼雜湊 | `@node-rs/argon2` | Argon2id | <!-- node-api -->
| 日誌 | `pino` | 結構化日誌 | <!-- node-api -->
| 執行環境 | `.NET 10` Minimal API | 後端執行環境與路由（`IEndpointModule` 自動註冊） | <!-- dotnet-api -->
| Request 驗證 | `NSwag` DTO（由契約生成）+ `AddValidation()` | API 邊界的格式與必填驗證 | <!-- dotnet-api -->
| 認證 | `JwtBearer` + httpOnly cookie | 驗證登入狀態 | <!-- dotnet-api -->
| 密碼雜湊 | `Konscious.Security.Cryptography.Argon2` | Argon2id | <!-- dotnet-api -->
| 日誌 | `ILogger` | 結構化日誌 | <!-- dotnet-api -->

### 資料與媒體處理

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 資料庫 | `SQL Server 2022` | 系統權威狀態 |
| 主鍵 | UUID v7（應用層產生） | 有序主鍵；DB 不設 default |
| ORM | `Prisma 6`（鎖定 6.x） | schema 與資料存取 | <!-- node-api -->
| ORM | `EF Core 10` | 資料存取與 entity configuration | <!-- dotnet-api -->

### 測試與驗證

<!-- 各端都要看得見 BDD techstack；未經使用者改判前，各端測試策略都是 E2E。 -->

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 後端 BDD techstack | `@cucumber/cucumber` + `tsx` + `Testcontainers`（SQL Server） | 後端 E2E：跑 `specs/truth/features/backend/` Gherkin，in-process 打 API 並驗 DB 權威狀態 | <!-- node-api -->
| 後端 BDD techstack | `Reqnroll` + `xUnit` + `WebApplicationFactory` + `Testcontainers.MsSql` | 後端 E2E：跑 `specs/truth/features/backend/` Gherkin，in-process 打 API 並驗 DB 權威狀態 | <!-- dotnet-api -->
| 前端 BDD techstack | `Playwright` + `@cucumber/cucumber` | webapp E2E：跑 `specs/truth/features/frontend/` Gherkin，操作畫面並對到後端權威狀態 | <!-- nextjs-web -->
| 架構守門 | `eslint-plugin-boundaries` | VSA 切片與層級隔離 | <!-- node-api nextjs-web -->
| 架構守門 | `ArchUnitNET` | VSA 切片隔離 | <!-- dotnet-api -->
| Lint / Format | `ESLint` + `Biome` | 型別安全規則與排版 | <!-- node-api nextjs-web -->
| Lint / Format | Roslyn analyzers + `StyleCop.Analyzers` + `CSharpier` | 程式碼規則與排版 | <!-- dotnet-api -->

### 共用與工具鏈

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| Monorepo | `pnpm` workspace + `just` | 套件管理與任務入口 |
| 共用套件 | `packages/core` | Result、ProblemDetails、assert 等跨 app 型別與工具 |
| TypeScript | `TypeScript 5` strict | 共用 `packages/tsconfig` 嚴格設定 | <!-- node-api nextjs-web -->
| 契約 codegen | `@hey-api/openapi-ts`（精確版號） | TS 端由 `specs/truth/contracts/openapi.yaml` 生成 | <!-- node-api nextjs-web -->
| 契約 codegen | `NSwag` | .NET DTO 由 `specs/truth/contracts/openapi.yaml` 生成 | <!-- dotnet-api -->

## 本次開發不引入的技術

- Desktop app
- PWA（Service Worker、離線快取）
- 多服務與服務間通訊：目前只有單一後端服務
- 行動端 `apps/mobile`（Expo / React Native）：首個需要行動端的 plan 由 `/technical-research` 決定驗收工具後引入
- `.NET` 後端：後端固定為 Node；換語言時從 Gherkin + DSL 重生，不做遷移 <!-- node-api -->
- `Node.js` 後端：後端固定為 .NET；換語言時從 Gherkin + DSL 重生，不做遷移 <!-- dotnet-api -->
- Web 前端：本專案目前沒有 web 端 <!-- no-web -->

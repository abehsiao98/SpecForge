# Phase 0 技術堆疊總結：{{PROJECT_TITLE}}

> 本檔是 `specs/truth/techstack.md` 的初始內容，由 `/specforge:init` 寫入；之後只由 `technical-research` 依需求增修。

## 三個基礎問題的答案（init 已回答，下游 skill 不再逐題必問）

| 問題 | 答案 |
| --- | --- |
| 各端 BDD techstack | {{BDD_ANSWER}} |
| 測試策略 | **E2E**（各端都是，未經使用者改判前不變） |
| 系統有哪些端 | {{ENDS_ANSWER}} |

驗收 feature 的歸屬：{{FEATURE_OWNERSHIP}}

## 技術堆疊總覽

本專案沒有驗證／授權（no auth）：沒有登入、token、密碼與路由保護。

{{END_SECTIONS}}

### 資料

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 資料庫 | `PostgreSQL 17` | 系統權威狀態 |
| 主鍵 | UUID v7（應用層產生） | 有序主鍵；DB 不設 default |
{{DATA_ROWS}}

### 測試與驗證

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
{{TEST_ROWS}}

### 共用與工具鏈

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| Monorepo | `pnpm` workspace + `just` | 套件管理與任務入口；共用工具鏈的版本在 `pnpm-workspace.yaml` 的 catalog |
| 共用套件 | `packages/shared` | Result、assert、ValueOf 等跨 app 的非契約型別與工具 |
| TypeScript | `TypeScript 6` strict | 共用 `packages/tsconfig` 嚴格設定 |
| 契約 codegen（TS） | `@hey-api/openapi-ts`（精確版號，`packages/contracts`） | 由 `specs/truth/contracts/openapi.yaml` 生成 TS 型別、client 與 Zod schema，供 TS 端共用（web、mobile；core 選 Hono 時也用） |
{{TOOLCHAIN_ROWS}}

## 範圍外

### 非目標（不做）
- 驗證／授權（登入、token、密碼雜湊、路由保護）
- Desktop app
- PWA（Service Worker、離線快取）
- core 之間的遷移工具：換 core（.NET Minimal API／Hono）時由契約＋Gherkin/DSL 重新產生，不做遷移

### 已設計，之後引入
- 行動端 `apps/mobile`（Expo / React Native）
- 雙 BFF 分層：Next.js／Expo 的 API routes 作薄 BFF，核心業務與 DB 收斂於 `services/core`

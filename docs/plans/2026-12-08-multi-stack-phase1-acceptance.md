# Multi-stack Phase 1 驗收（使用者手動執行）

## 目的

手動驗收 Phase 1：證明 `/specforge:init` 產出正規化後的佈局，且兩個 BDD 端都能實際跑起來。

這是自動化環境跑不了的唯一檢查（需要 Docker + pnpm + .NET），由使用者親自執行，比照 MVP 的 user-run smoke，不屬於自動化 pipeline。

## 步驟

1. 在一個空目錄執行 `/specforge:init`。
2. 確認產出：
   - `services/core/`（.NET core）
   - `apps/web/`（Next.js）
   - `packages/shared/`
   - `specs/truth/features/core/` 與 `specs/truth/features/web/`（init 時為空殼）

## 兩項 smoke（都必須通過）

- (a) `dotnet test services/core` → 輸出 `Passed: N`，N ≥ 1 且 `Failed: 0`。
- (b) `pnpm --filter web exec bddgen && pnpm --filter web exec playwright test` → 輸出 `passed`，數量 ≥ 1，且無 failure。

**0 個 scenario 視為失敗。**

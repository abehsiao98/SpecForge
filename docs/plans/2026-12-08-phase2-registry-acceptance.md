# Phase 2 registry brick 驗收（使用者手動執行）

## 目的

手動驗收 Phase 2 第一塊（registry＋選 stack）：證明 registry 驅動的 `/specforge:init` 產出的專案與先前佈局一致，techstack 正確填值，且兩個 BDD 端都能實際跑起來。

這是自動化環境跑不了的唯一檢查，由使用者親自執行，比照 Phase 1 的 user-run smoke。

## 前置

Docker 已啟動、pnpm（>= 9）、.NET（>= 10）、node（>= 26）。init 檢查的是所選各 stack 的 `prereqs` 聯集，缺任一項會停止並告知。

## 步驟

1. 在一個空目錄執行 `/specforge:init`，只回答專案名稱。
2. 確認 init 回報自動選定 stack（各端只有一個，不會問選擇題）：core=`.NET 10 Minimal API (Reqnroll)`、web=`Next.js App Router (playwright-bdd)`。

## 驗收項目

- (a) 佈局與現況一致：`services/core/`、`apps/web/`、`packages/shared/`、`specs/truth/`（含 `contracts/` 空殼與 `techstack.md`）都存在。
- (b) techstack：`specs/truth/techstack.md` 已填值（`{{PROJECT_TITLE}}` 已換成專案名稱）；專案內搜尋 `\{\{[A-Z_]+\}\}` 為 0 筆；`techstack.template.md` 沒有出現在專案任何位置。
  注意：init **不會**建立 `specs/truth/features/core/` 與 `specs/truth/features/web/`；這兩個正規 feature 目錄在第一次 `/build` 時才會產生。下方 smoke 的 scenario 來自模板自帶的 smoke feature（core `Tests/Smoke/*.feature`、web `e2e/smoke/*.feature`），與 `specs/truth/features` 無關。
- (c) 兩項 smoke 都通過，scenario 數 >= 1：
  - core：`dotnet test services/core` → `Passed: N`，N >= 1 且 `Failed: 0`。
  - web：`pnpm --filter web exec bddgen && pnpm --filter web exec playwright test` → `passed` 數量 >= 1，無 failure。

**0 個 scenario 視為失敗。**

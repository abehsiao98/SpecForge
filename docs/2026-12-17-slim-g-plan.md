# 精簡 G 實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL：用 superpowers:subagent-driven-development 或 superpowers:executing-plans 逐 task 執行；步驟用 `- [ ]` 追蹤。

**Goal：** 執行 `docs/2026-12-12-slim-and-real-design.md` §G（2026-12-17 精簡版）：把每個系統都會用到的固定做法寫進 stack 模板，用測試或 lint 把關。

**Architecture：** 分段做。每段：改 stack 模組 → `node scripts/real-run.ts` 兩個 core＋web 全綠 → 派 subagent 審查 → commit。本文件寫全部路線；各段開工時才展開細部 task，因為各段要新增的套件得先給使用者確認，寫法也要等實機跑過才定得下來（設計文件 2026-12-17 進度）。已完成的段只留之後還用得到的事：結果記在設計文件的進度，細部與探測紀錄在 git 歷史（`56407e4` 版的這份文件）。

**Tech Stack：** Node 26 直跑 TypeScript（`node --test`）、Docker、just；stack 模組 `stacks/`。

**Spec：** `docs/2026-12-12-slim-and-real-design.md` §G（含 2026-12-17 進度的三個翻案、套件清單與規範瘦身）、§H（real-run 也是升級的驗證）；`docs/重構計畫.md` §3.6、§4.1、§7。

## Global Constraints

- 只依 `docs/` 的定案做；需求問題用選擇題問使用者（背景＋推薦），技術問題自己決定。
- 檔名 ASCII；script 一律 TS、Node 直跑。
- 版本一律寫精確版號；新增套件動手前先列給使用者確認。
- 模板註解只在「不寫會被改壞」的地方留一行原因。
- 規則搬進模板（lint、測試、骨架）後，同時從 stack 規範刪掉。
- 每段的閘門：靜態（`node --test "scripts/*.test.ts" "skills/gherkin-and-dsl/scripts/*.test.ts"`、`node scripts/check-skills.ts`、`node scripts/check-registry.ts`）＋ `node scripts/real-run.ts` 全綠 → subagent 審查 → commit 到本機 `main` → push（使用者 2026-12-18 決定：每段 commit 後直接 push）。

## 路線

| 段 | 內容（設計文件） | 要先給使用者確認的套件 | 狀態 |
| --- | --- | --- | --- |
| ⓪ | `scripts/real-run.ts`（§G ⓪） | 無 | 完成 `debabbb` |
| 1 | 規範瘦身＋lint 補強（2026-12-17 進度、§D） | 無 | 完成 `5e2de7f` |
| 2 | ① 錯誤、追蹤與維運 | 無 | 完成 `614aa58` |
| 3 | ② 設定與時間 | `Microsoft.Extensions.TimeProvider.Testing`、`Microsoft.CodeAnalysis.BannedApiAnalyzers` | 完成 `b646835` |
| 4 | ③ 資料存取（`version` 只給契約有 PUT 的表） | `EFCore.NamingConventions` | 完成 `7b9d3c6`、`56407e4` |
| 5 | ④ 契約慣例（body 回歸自然語意）＋ real-run 的固定探測。探測檔要在 init 之後加進專案：先 commit 它，或在加之前就驗完 git，否則 git 檢查必紅 | 無 | |
| 6 | 登入預留：core 只驗 JWT Bearer，測試用對稱 dev key 簽假 token；401／403 的固定出口。endpoint 若預設要驗章，第 5 段的探測要跟著帶 dev token | .NET 的 `Microsoft.AspNetCore.Authentication.JwtBearer` | |
| 7 | ⑤ web | 表單套件（推薦 TanStack Form）；TanStack Query 已在 catalog | |

表中的套件使用者 2026-12-18 已一次確認（表單用 TanStack Form）；實作時發現用不到的就不加，並回報。

順序的理由：①～⑤ 照設計文件的相依（③ 的時間欄位要 ② 的時鐘、③④ 的 409 要 ① 的錯誤格式、⑤ 要 ①②④ 與登入的出口）。

## 已完成的段留下的事

### 帶到第 5 段

- NSwag 的 `dateType` 改成 `System.DateOnly`（③ 的日期型別）。契約的 `format: date` 現在產生 `DateTimeOffset`，產生的 converter 用 `DateTimeOffset.Parse`，沒帶 offset 的字串依伺服器的時區解讀。和 ④ 的時間解析（只收 `Z`）一起做；產生的程式也受 `BannedSymbols.txt` 檢查，要先改 `dateType` 才能禁 `DateTimeOffset.Parse`。

### 接受不修（第 4 段的審查）

- 一個名稱不是 `CreatedAt` 的屬性對到 `created_at` 欄位時不會被填（命名照規範就不會發生）。
- 必填關聯的子列還被追蹤時刪父層，EF Core 先丟例外（500），不是資料庫擋下的 409。
- Hono 一個 statement 只讀一次時鐘、.NET 的 `CreatedAt`、沒追蹤與版本的檢查，都只靠一次性探測：基線兩個 core 共用，這些是各自的防呆。
- 拿掉 `DataConventions.Apply` 裡不連帶刪除的那行，測試仍綠（probe 的外鍵由 SQL 建）：它只在之後產生的 migration 看得到，模板在那行留了一行原因。

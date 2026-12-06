# specforge

Claude Code plugin 形式的 BDD 框架（Claude-only）。使用者只用 `/specify` 與 `/build`，AI 產出規格、程式碼與測試。

## 內容

- `docs/重構計畫.md`：已核准的設計，只記錄定案內容；§10 是尚未決定的事項（都不擋 MVP）。
- `docs/plans/2026-12-06-specforge-mvp.md`：MVP 實作計畫，10 個 task，**全部尚未開始**。
- `skills/`：已決定保留的 15 支 aixbdd skill。內容是原版，只有檔名改成英文；計畫中的修改還沒套用。起點標為 git tag `aixbdd-baseline`。
- `ref/`：實作計畫會用到的素材，不屬於 plugin：
  - `ref/port/`：init 骨架、tech-spec 底稿、TS 稽核腳本。
  - `ref/clarify-over-specs-rules/`：要併入 `write-spec` 修訂模式的 2 份 rule。

## 下一步

從實作計畫的 **Task 1** 開始執行，用 `superpowers:subagent-driven-development`（使用者已選定：每個 task 由新 agent 實作、另一個 agent 審查）。Task 10 由使用者親自操作。

## 規則

- 只依 `docs/` 裡的定案內容做事；沒寫的就問使用者，不要從 git 歷史或其他專案（如 `C:\ICA`）撿回舊決策。
- 檔名、目錄名一律英文（ASCII）；檔案內容可以是中文。
- 使用者偏好：
  - 專案要輕：只有能讓我們少維護東西的工具才採用。
  - 需求問題問使用者，技術問題自己決定。
  - 要使用者決定時，用選擇題，附上背景說明和推薦選項。

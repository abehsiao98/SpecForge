# specforge

Claude Code plugin 形式的 BDD 框架（Claude-only）。使用者只用 `/specify` 與 `/build`，AI 產出規格、程式碼與測試。

## 內容

- `docs/重構計畫.md`：已核准的設計，只記錄定案內容；§10 是尚未決定的事項、§11 是減重候選 backlog（都不擋 MVP）。
- `docs/plans/2026-12-06-specforge-mvp.md`：MVP 實作計畫，10 個 task。Task 1–9 **已完成**（在 `main`）；Task 10（使用者手動 live init smoke）**待使用者驗收**。
- `skills/`：移植自 aixbdd 的內部 skill（檔名英文）。MVP（Task 1–9）與 multi-stack Phase 1 的修改**已套用**（命名正規化為 `core`/`web`、佈局 `services/core`+`apps/web`+`packages/shared`）。原版起點為 git tag `aixbdd-baseline`。
- `aixbdd/`：使用者放的 aixbdd 原始碼 clone（自帶 `.git`），只供參考，**不屬於 plugin、不進版控**（已 gitignore）。原本的 `ref/` 已於 2026-12-09 刪除。

## 下一步

MVP（Task 1–9）與 multi-stack Phase 1 已完成並在 `main`。接下來：**(1)** 使用者手動跑 MVP Task 10 與 Phase 1 的 live init smoke 驗收；**(2)** Phase 2 多 stack 擴充，第一塊＝registry＋選 stack（設計見 `docs/2026-12-08-phase2-stack-registry-design.md`，待核可後進實作計畫）。沿用 `superpowers` 流程（brainstorm→plan→實作）。

## 規則

- 只依 `docs/` 裡的定案內容做事；沒寫的就問使用者，不要從 git 歷史或其他專案（如 `C:\ICA`）撿回舊決策。
- 檔名、目錄名一律英文（ASCII）；檔案內容可以是中文。
- 使用者偏好：
  - 專案要輕：只有能讓我們少維護東西的工具才採用。
  - 需求問題問使用者，技術問題自己決定。
  - 要使用者決定時，用選擇題，附上背景說明和推薦選項。

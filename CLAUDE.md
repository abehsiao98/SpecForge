# specforge

Claude Code plugin 形式的 BDD 框架（Claude-only）。使用者以 `init` 建立專案，之後只用 `/specify` 與 `/build`；AI 產出規格、程式碼與測試。

## 內容

- `docs/重構計畫.md`：已核准的設計，只記錄定案內容；§10 是尚未決定的事項、§11 是減重候選 backlog。
- `docs/2026-12-12-slim-and-real-design.md`：進行中的改造、執行順序與進度。
- `docs/adding-a-stack.md`：維護者新增 stack 的步驟。
- `skills/`：plugin 的 skill，不含技術名稱。`skills/init/scripts/init.ts` 建立專案。
- `stacks/`：stack 模組，目錄即 registry（說明在 `stacks/registry.ts` 開頭）：`frame/` 是每個專案都有的部分，`<端>/<id>/` 是各 stack 的 `stack.ts`、骨架與規範。版本寫死在這裡的精確版號，`init` 只照抄。
- `.claude/skills/upgrade-stacks/`：維護者更新 stack 版本或技術的 skill（放本機、不隨 plugin 出貨；只有它會改 stack 寫死的版本）。
- `ref/`：使用者放的參考素材（aixbdd 原版 skill），只供參考，不進版控。

## 驗證

- 靜態：`node --test "scripts/*.test.ts" "skills/gherkin-and-dsl/scripts/*.test.ts"`、`node scripts/check-skills.ts` 與 `node scripts/check-registry.ts`。
- 實機：`node skills/init/scripts/init.ts create "<名稱>" --core <dotnet|hono> --dir <空目錄>`（需要網路與 Docker），全綠、產生的專案 `just check` 也綠，才算模板沒壞。

沿用 `superpowers` 流程（brainstorm→plan→實作）。

## 規則

- 只依 `docs/` 裡的定案內容做事；沒寫的就問使用者，不要從 git 歷史或其他專案（如 `C:\ICA`）撿回舊決策。
- 檔名、目錄名一律英文（ASCII）；檔案內容可以是中文。
- 使用者偏好：
  - 專案要輕：只有能讓我們少維護東西的工具才採用。
  - 需求問題問使用者，技術問題自己決定。
  - 要使用者決定時，用選擇題，附上背景說明和推薦選項。

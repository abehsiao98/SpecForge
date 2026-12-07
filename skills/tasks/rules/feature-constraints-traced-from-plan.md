# Feature constraints traced from plan

1. `MUST` Feature `Shared Must Read` 必須從 plan 介面回追 planner 產物：不得只複製 feature、同模組 `dsl.md` 與 `specforge:dsl-refine` 列；必須從該列回追 `plan.md` 的系統介面，把**該介面 planner 已寫下、且約束這個 feature** 的產物列入，並寫到具體部位。回追順序固定，不得改成掃全部 Core Inputs 或憑介面名稱猜檔案：
   1. 看 `specforge:dsl-refine` 列的 Truth 路徑，取出介面與模組（例如 `frontend/工位終端`）。
   2. 到 `plan.md`「系統介面的盤點」找涵蓋這條路徑的系統介面。
   3. 看該介面在 Wave 裡交給哪個 planner（`specforge:ui-plan`、`specforge:api-plan`、`specforge:data-plan`；techstack 對 `specforge:technical-research`）。
   4. 把那個 planner **現在已產出、且約束這個模組**的檔列入 `Shared Must Read`。
   5. 只綁這個模組；不得把全部 `ui/*.html`、全部 api group 或整份 `data-model.dbml` 塞進每個 Feature phase。
   - truth 產物用同份 `truth-delta.md` 的 `specforge:api-plan`／`specforge:data-plan`／`specforge:technical-research` 列對到這個模組；plan-side 產物（路徑不在 `specs/truth/**`）用該 planner 自己的 plan 點名（如 `ui/ui-plan.md` 該畫面的「對應雛形檔案」）。
   - 不為個別技術（MUI、CSS、雛形檔名）另開規則。Foundational 仍可空白；本條只約束 Feature phase。
   - 例：ADD `frontend/工位終端/登入操作與動態表單.feature` → plan.md 對到 UI 介面（planner `specforge:ui-plan`）→ `Shared Must Read` 除 feature／模組 dsl／truth-delta 列外，加 `ui/ui-plan.md`（工位終端的視覺方向、畫面與流程）與 `ui/index.html`（工位終端雛形）。
2. `MUST` 回追點名的檔不存在、`plan.md` 找不到涵蓋該路徑的系統介面、或 planner plan 沒有對應列：停止該介面的 Feature phase，回交該 planner（缺雛形或 `ui-plan.md` → `specforge:ui-plan`；缺契約 → `specforge:api-plan`；缺資料模型 → `specforge:data-plan`；缺 techstack → `specforge:technical-research`）。不得把 Goal 改成「畫面可空白」或「先不綁產物」後繼續輸出 `[BDD-GREEN]`；Foundational 的「畫面可空白」不得覆蓋 Feature phase。
3. `MUST` plan-side 產物加 quality gate，truth 產物以 GREEN 為閘門：
   - 回追到的產物在 `specs/truth/**`：該 Feature 的 `Test Scope` 全綠就是閘門，不再加題。
   - 不在 `specs/truth/**`：在**最後一個**用到它的 Feature phase 之後，剛好加一題 `T### subagent review (<產物名> quality gate)`；同一產物家族本輪只加一題，不按 feature 各加一題（例：三個 frontend phase 共用雛形家族，只在最後加一題 ui gate；後端只綁契約與資料模型，不加 ui gate）。
   - 這題的 `Read` 是本輪用到的該家族 plan-side 產物與已實作的對應產品面。通過條件是產品對齊該 plan-side 產物，`Test Scope` 全綠不能代替；這題不改 truth、不加 feature、不重跑 GREEN 當通過條件。
   - 本輪沒有 plan-side 產物，整題省略；不得發明新 marker。

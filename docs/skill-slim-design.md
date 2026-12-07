# specforge skill 瘦身重構設計

> 狀態：已核准（2026-12-07）。依使用者回饋簡化：不寫瘦身方法論，只寫每支 skill 的用處與一條原則。
> 依據：`docs/重構計畫.md`（已核准）。範圍：`skills/` 內 15 支 skill 的內容；不改使用者流程與 pipeline 組成。

## 1. 為什麼

內部 15 支 skill 從 aixbdd 逐字移植，共約 8,300 行。重量來自三類：成對的 Good/Bad 範例填充、跨檔與跨 skill 的重複、對本設計已失效的死規則（例：technical-research 的「三題必問」——init 已把答案預先寫進 `techstack.md`）。使用者面對的流程已夠精實；要讓框架好讀、不過度設計，就把這些內部重量砍掉。

## 2. 原則（怎麼瘦）

每支 skill 只保留兩件事：

- **用處**：它負責什麼、產出什麼、不碰什麼（§3 清單）。
- **做法**：它的 SOP 與真正需要的操作規則。

砍掉：成對 Good/Bad 範例填充（規則真的會被誤解才留一個最小範例）、重複（同一政策只寫一次，其餘引用）、死引用（`/plan-with-class-diagram`、`/skill-engineering`）。

**操作規則不是填充，要留。** 例如 implement 的「紅燈先行、測試對齊後才寫產品碼、逐 task 驗證回寫」、dsl-refine 的「每個 Example 單一 Act」、gherkin-and-dsl 的「每個 step 對應唯一 DSL」——這些就是這幾支 skill 的用處本身。

通用的 clarify/提問政策目前散在 5 支 skill，只寫一次（放 clarify 或一份共用檔），其餘引用。

## 3. 每支 skill 的用處

| skill | 用處 |
| --- | --- |
| write-spec（←specify） | 把需求整理成 `spec.md` 與需求 checklist，開新的 plan package；不碰 truth |
| clarify | 需求有缺漏或模糊時，用好懂的選項直接問使用者拍板，不腦補 |
| spec-by-example | 把 spec 收斂成 PM 看得懂的驗收 Gherkin（plan 層） |
| ui-plan | 產出 UI 規劃與可點擊的靜態 HTML 雛形（plan 層） |
| technical-research | 做技術決策、產 `research.md`，並更新 `techstack` truth |
| system-analysis | 盤點系統介面、安排分析順序，委派 api/data/ui-plan |
| api-plan | 維護 OpenAPI 契約 truth |
| data-plan | 維護 DBML 資料模型 truth |
| truth-delta | 記錄本輪對 truth 的 ADD/MODIFY/DELETE/NOOP，供下游對齊 |
| dsl-refine | 把驗收 Gherkin 拆成可執行的介面 feature + DSL truth（原子化、單一 Act） |
| gherkin-and-dsl | 收斂 Gherkin 與 DSL，讓 PM 讀得懂、AI 能直接寫測試；附拓樸稽核腳本 |
| tasks | 把 plan 轉成 implement 可逐步執行的 `tasks.md` |
| implement | 依 `tasks.md` 逐個 task 執行到交付，驗證後回寫，不跳步驟 |
| bdd | 在指定 feature 內以 red/green/refactor 推進測試與產品碼 |
| constitution | 建立/修改專案自己的規範（`.claude/constitution/`） |

`data-plan` 目前只有 33 行、沒有多餘內容，就是其他 skill 瘦身後該有的樣子。

## 4. 與 MVP 計畫的關係

- 本設計取代 `docs/plans/2026-12-06-specforge-mvp.md` Task 2「逐字保留」的約束：移植時就依 §2 瘦身。
- 受影響 Task：2（移植＋瘦身）、4（write-spec／spec-by-example）、6（build／system-analysis）、7（bdd／implement）。

## 5. 驗證

`check-skills.ts` 0 錯誤（結構正確、引用都在）；行為正確性最終由計畫 Task 10 在 sandbox 實跑一輪確認。

# Truth delta impact and task types

1. `MUST` 盤點只用來寫 Phase 3，不得輸出 Impact Audit phase：`truth-delta.md` 含 `MODIFY` 或 `DELETE` 時，寫 Phase 3 前盤點受影響的 truth feature/dsl、既有 step definitions、fixtures、helpers、focused tests、產品分支與回歸測試面，用來決定 ALIGN／REMOVE／RED、Foundational 的 `Read` 與 Feature 的產品碼落點。不得寫成 `Truth Delta Impact Audit` phase，也不得輸出給 `specforge:implement` 做的 T00x。
2. `MUST` Setup 與 Foundational：
   - Phase 1 `Setup` 只在本輪有新增技術時建立：寫清套件名、配置、技術環境與最後的 smoke-test；不寫 DSL 語意、不寫產品行為。沒有新增技術就省略；不得把 helper、fixture 或落點骨架塞進 Setup。
   - Phase 2 `Foundational` 只建立後續實作程式、測試共用元件、入口、fixture、helper 與落點骨架；每則必須寫「只做／不做」。
   - Setup 與 Foundational 不得偷做 Phase 3 測試層或 Feature Green。
3. `MUST` 測試層集中在 Phase 3，Feature phase 只留產品碼任務：
   - `ADD` 的句，或本輪 Feature 用到、尚無 stepdef 的句：Phase 3 `[BDD-RED]`；Feature phase 只留 `[BDD-GREEN] -> [BDD-REFACTOR]`。
   - `MODIFY` 的句：Phase 3 `[BDD-ALIGN]`；Feature phase 只留 `[BDD-GREEN] -> [BDD-REFACTOR]`。
   - `DELETE` 的句：Phase 3 `[BDD-REMOVE]`；Feature phase 只留 `[CODE-REMOVE] -> [REGRESSION]`。
   - DSL row 僅搬移唯一權威位置且語意不變時仍屬 `MODIFY`；Phase 3 只對齊精確參照與既有測試入口，不拆成 `[BDD-REMOVE]` 與 `[BDD-RED]`。
   - 不得把 `[BDD-RED]`／`[BDD-ALIGN]`／`[BDD-REMOVE]` 寫進 Feature phase；不得把 DELETE 硬塞成新增式 RED，也不得把 MODIFY 當作全新 feature file。
4. `MUST` Phase 3 必須列出本輪 Feature 用到的全部待處理 DSL：truth-delta 的 `ADD`／`MODIFY`／`DELETE` 句，加上本輪 Feature 用到、尚無 stepdef 的句（只列 truth-delta 改過的句，Green 會卡在沒寫的 Given）。一條 DSL 一個 `[P]` task；語意沒變且 stepdef 已在的句不列。`[BDD-ALIGN]` 只改既有測試使其表達最新版 `StepDef 實作語意`；`[BDD-REMOVE]` 只移除或改寫仍保護舊 truth 的測試；`[BDD-RED]` 依 `dsl.md` 該列寫出 stepdef，完成時這句可被跑到、失敗只能是 assertion 或產品行為。三者都不寫產品碼。
5. `MUST` DELETE 的產品行為留在 Feature phase：`[BDD-REMOVE]` 在 Phase 3 完成測試層清理；`[CODE-REMOVE]` 在 Feature phase 移除或關閉支援舊 truth 的產品分支、API 投影、資料欄位或 UI 行為；`[REGRESSION]` 跑該 phase 的 `Test Scope`，證明新版 truth 成立且舊行為沒有被測試繼續保護。只刪產品碼而留下過期測試是錯的。

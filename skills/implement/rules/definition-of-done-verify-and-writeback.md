# Definition of Done, verify and write-back

1. `MUST` task 只有在實作與對應驗證都完成後才算完成：所需變更已實作、檔案已寫入、已完成與該 task 直接相關的驗證（targeted tests、lint、型別檢查、手動流程驗證、契約對照或啟動檢查，依 task 類型收斂）。「程式已寫完但還沒驗證」不算完成。
2. `MUST` 當且僅當實作與驗證都完成，才可將該 task 從 `- [ ]` 改為 `- [X]`。不得預先打勾，不得把同批尚未驗證的 task 一起改；回寫時只改實際完成的 task，其他狀態不變。
3. `SHOULD` 每輪完成回報說明：完成了哪些 task、做了哪些驗證、是否補強 repo hygiene、下一個已解鎖 task 是什麼或為何暫停。聚焦執行狀態與關鍵決策，不寫冗長 changelog。
4. `MUST` Setup、Foundational、Phase 3、Feature 使用不同完成條件（phased gates）：
   - Setup：該則寫明的套件與配置已在，且 smoke-test 證明連得上。不得要求 Feature 全綠，不得把送訊語意寫進 Setup。
   - Foundational：該則「只做」的實作程式、測試共用元件、入口、fixture、helper 或落點骨架已在，且沒有越過「不做」。不得要求 DSL 語意已對齊或產品碼已綠。
   - Phase 3 `[BDD-ALIGN]` / `[BDD-REMOVE]` / `[BDD-RED]`：該句測試語意已對齊 `dsl.md` 的 `StepDef 實作語意`且可被跑到；失敗只能是 assertion 或產品行為，不能是 undefined step。不得要求產品碼已綠（先正確地紅燈，ALIGN 時測試仍紅是正常的，不得因此拒絕回寫）。
   - Phase 3 review：本輪所有 Feature phase 的 `Test Scope` 跑起來沒有 undefined step，且 review subagent 沒有任何 issues。
   - `[BDD-GREEN]`：該 phase 的 `Test Scope` 全綠。
   - `[CODE-REMOVE]` / `[REGRESSION]`：過期產品行為已移除，`Test Scope` 通過，舊行為沒有被測試繼續保護。不得因新增測試通過，就把仍保護舊 truth 的測試留著並回寫 `[X]`。
5. `MUST` 額外閘門（附加於上述各 phase 完成條件，不取代任何測試閘門）：task 若改到 `specs/truth/contracts/**`，除原有驗證外，還須執行 `npx --yes @redocly/cli@2 lint specs/truth/contracts/openapi.yaml` 並通過，才可回寫 `[X]`。

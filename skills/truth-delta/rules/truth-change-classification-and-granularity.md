# truth-delta 記錄規則

- Level: `MUST`

## 每個 owner 一張表

- `truth-delta.md` 為每個 truth owner 保留獨立 section：`specforge:technical-research`、`specforge:api-plan`、`specforge:data-plan`、`specforge:dsl-refine`。
- 每個 section 只記該 owner 負責的 truth 規格，不把 API、data、techstack、interface feature 的變更混在同一張表。
- 每張表固定四欄：`動作`、`Truth 規格`、`改動摘要`、`原因`。

## 動作分類

- `ADD`：新增既有 truth 中不存在的語意單元。
- `MODIFY`：改變既有語意單元的欄位、行為、生命週期、驗證條件、輸出內容或測試契約。
- `DELETE`：從 current truth 移除既有語意單元，或明確宣告某既有行為不再成立。
- `NOOP`：owner 已檢查其負責 truth 範圍，但本輪不需修改（明示檢查範圍與原因）。
- 不得使用 `UPDATE`、`CHANGE`、`NEW`、`REMOVE` 等未定義動作。

## 語意單元粒度

- `Truth 規格` 不只寫檔案路徑，要用 `->` 指到下游可定位的語意單元：
  - API：operation、schema、field、error code、response shape
  - Data：table、enum、ref、field、index、lifecycle note
  - Feature：feature file、Rule、Example、DSL 句型
  - Techstack：分類、採用技術、排除技術、測試驗證策略
- 例：`| ADD | specs/truth/contracts/openapi.yaml -> POST /rooms/{roomId}/messages | 新增送出房間訊息 API。 | 聊天需要獨立命令入口。 |`

## 高影響 MODIFY / DELETE 需有確認依據

- 移除 API、改變既有 request/response 語意、刪除資料欄位、改寫既有 feature 行為或削弱 DSL 驗證契約，owner 必須先完成 `specforge:clarify` 或在 handoff 提供明確使用者決策，且原因欄寫出該決策。
- truth-delta 不替 owner 做產品決策；缺少確認依據就停止寫入，要求回到 owner 的 clarify gate。低風險新增、補充描述或不改外部語意的整理可直接記錄。

## DSL 僅搬移權威位置記為 MODIFY

- DSL row 的句型、參數、DataTable、預設值與實作契約都未變，只是從模組 DSL 升格到介面根共用 DSL（或反向下放），記為**一筆 `MODIFY`**：`Truth 規格` 同時列舊位置、新位置與 DSL 句型，摘要寫「權威位置搬移，語意不變」。
- 不得拆成 `DELETE + ADD`，否則下游會誤判為移除舊行為並新增另一個行為（產生錯誤的 BDD-REMOVE 與 BDD-RED）。搬移同時改了契約仍用 `MODIFY`，但摘要要另列實際語意改動，不得宣稱語意不變。
- 例：`| MODIFY | specs/truth/features/backend/房間聊天/dsl.md → specs/truth/features/backend/dsl.md -> Then: 這次操作被拒絕 | 權威位置搬移，語意不變。 | 第二個模組開始使用完全相同契約。 |`

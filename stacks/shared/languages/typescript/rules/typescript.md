---
paths:
  - "**/*.ts"
  - "**/*.tsx"
---

# TypeScript 程式碼約束

寫法由 lint 和型別檢查管，紅了照訊息改。這裡只寫它們管不到的：

- 型別從契約或 Zod schema 推導，不手寫重複的。契約的型別和 Zod 從 `@{{PROJECT_NAME}}/contracts` 和 `@{{PROJECT_NAME}}/contracts/zod` 拿。
- 有好幾種狀態的資料用 discriminated union，不用一堆選填的欄位。
- 呼叫端要分別處理的失敗回 `Result<T, E>`（`@{{PROJECT_NAME}}/shared/result`），錯誤用 `kind` 區分；第三方的例外用 `tryCatchAsync` 轉。其他的照常丟例外，由框架的錯誤出口處理。
- 該有值卻沒有是錯誤：用 `assertDefined`（`@{{PROJECT_NAME}}/shared/assert`），不用 `??` 補一個假的值。
- 依賴（資料庫、時鐘、外部服務）由參數傳入：`({ db, clock }: Deps) => async (input) => …`。
- 能不公開的就不公開：只有同一個檔案用的不 `export`。
- 註解只寫為什麼：只在不寫原因就容易被改壞的地方留一行。

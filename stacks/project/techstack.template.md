# 技術堆疊：{{PROJECT_TITLE}}

> 本檔由 `/new-project` 照 SpecForge 的 `stacks/` 寫好，之後不改。需求要用這裡沒有的技術時，`/discuss-requirements` 會停下來問。

## 各端與測試

| 項目 | 內容 |
| --- | --- |
| 系統有哪些端 | {{ENDS_ANSWER}} |
| 功能的測試 | 每一端都用同一支通用測試碼（`packages/acceptance`），照 `specs/truth/features/` 的 Gherkin 和 `bindings.yaml` 從外面測：`core` 從 API，`web` 用真的瀏覽器接真的 core（E2E） |

## 技術堆疊總覽

本專案還沒有登入：不發 token、不存密碼，也沒有角色與權限。core 只預留驗 token。

{{END_SECTIONS}}

### 資料

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 資料庫 | `PostgreSQL` | 系統權威狀態 |
| 主鍵 | UUID v7（應用層產生） | 有序主鍵；DB 不設 default |
{{DATA_ROWS}}

### 設計慣例（固定基線，設計 API 與資料時照這些走）

以下做法每個系統都一樣、已寫進模板並由測試或 lint 把關；`/build-product` 設計 API 與資料時照這些走，不必再問，也不要另立一套。

- **命名**：資料庫一律 snake_case，和 DBML 一致。
- **id／時間／日期**：id 用 UUID v7（應用層產生，DB 不設 default），契約 `format: uuid`。時間一律存 UTC，契約欄位 `format: date-time`、只收 `Z` 結尾、西元 100 年以後；只有日期的值（到期日、生日）用日期型別、契約 `format: date`（TS 維持 `2026-01-31` 字串，不轉 Date）。
- **列舉／數字**：列舉存成文字，值就是契約的字串（不用 PostgreSQL 的 enum 型別），JSON 欄位裡的名稱也和契約一樣，契約只收列出的字串。數字一律寫 `minimum`、`maximum`，整數標 `int32`／`int64`（對應 DBML 的 `int`／`bigint`），`int64` 不超過 2^53−1。金額先不定，第一個需要的功能出現時再定。
- **每張表的固定欄位**：每張表都有 `created_at`、`updated_at`，由基礎設施自動填（取自注入的時鐘，DB 不設 `now()` 預設）。契約有 PUT（會被更新）的表另加 `version`（更新時加一）；唯讀／查找／只增的表不加。
- **關聯與索引**：外鍵預設不連帶刪除，刪到被引用的資料回 409；要連帶刪除在 DBML 的關聯寫明。外鍵、以及列表會用到的篩選／排序欄位，DBML 都要有索引（`just accept core` 會查例子用到的那些）。不可重複的規則用唯一索引；要指出是哪個欄位時，在表定義旁寫明該唯一索引對應哪個請求欄位。
- **分頁**：回多筆的 GET 都分頁，預設 offset：引用契約的共用參數 `Limit`、`Offset`（`components/parameters.yaml`；每頁的預設與上限只改那裡），回 `items`＋`total`（`items` 的 `maxItems` 等於 `Limit` 的上限），排序最後一律加 id；core 有現成的寫法，契約 lint 檢查。一筆資料裡有自己的明細、還有別的欄位的不算。cursor 格式（傳 `limit`＋`cursor`，回 `items`＋`nextCursor`）留給第一個需要的功能（例如無限捲動），到時再加程式與契約規則。
- **字串長度**：代碼／短名稱 64、單行文字 255、多行文字 2000、陣列 100；uuid、日期時間等固定格式字串免填。文字欄位一律 `minLength: 1`，單行文字（上限 255 以內）另寫 `pattern: '^[^\r\n]*\S[^\r\n]*$'`（不收純空白、換行）。單行文字由 core 去掉前後空白，再檢查、再存；多行文字和 `format: password` 照原樣。文字的 `format` 只用 `uuid`、`date`、`date-time`、`password`，email 這類寫成 `pattern`。字數一個表情符號算 1 個，只用 `maxLength` 限制，不寫在 `pattern` 裡。`pattern` 一律 `^` 開頭、`$` 結尾，數字寫 `[0-9]` 不寫 `\d`，也不寫 `.`、`\w`、`\b`、`\p`：不然兩種 core 讀法不同，契約 lint 會擋。
- **不合時的提示**：寫在那個欄位的 `x-messages`，和限制放在一起，例如 `x-messages: { required: 請輸入標題, minLength: 請輸入標題, maxLength: 標題最多 100 字 }`。可以寫的有 `required`（沒送）、`type`（型別、格式或列舉值不對），和欄位有的限制（`minLength`、`maxLength`、`pattern`、`minimum`、`maximum`、`minItems`、`maxItems`）。core 放進 `errors` 的那個欄位，前端產生的 Zod 也用同一句；沒寫的用內建的白話文字，例如「這個欄位必填。」「最多 255 個字。」。欄位是 `$ref` 時，寫在它指到的那個 schema。
- **契約的寫法**：契約 lint 只准兩種 core 都做得到的寫法，其他都擋，訊息會寫怎麼改。
  - 欄位：每個 schema 都寫 `type`（`string`、`integer`、`number`、`boolean`、`array`、`object`），限制只用上面提到的，加上 `exclusiveMinimum`、`exclusiveMaximum`、`minItems`。`enum` 只放文字；有 `enum`，或 `format` 是 `uuid`、`date`、`date-time` 的，不寫長度和 `pattern`。不用 `multipleOf`、`uniqueItems`、`readOnly`、`writeOnly`。
  - 物件：列出全部欄位，寫 `additionalProperties: false`；不合併（`allOf`）、不二選一（`oneOf`、`anyOf`）、不用 map（鍵值改成物件陣列）。
  - 必填和可空：該必填的列進 `required`，選填的可以不送，該可空的寫 `nullable: true`，請求與回應一致。可空的引用和列舉寫 `nullable: true` 加 `allOf: [$ref]`，不寫 `type`。
  - 陣列：不放 null；請求裡的只放物件、列舉值，或 uuid／日期／日期時間字串，其他值包進物件。
  - 參數：只放 path 和 query，用 `schema` 寫（不用 `content`），不寫 `style`、`explode`：陣列寫成重複的名字（`tags=a&tags=b`）。預設值 `default` 只有參數能寫，而且要合它自己的限制。
  - 操作：只用 GET、POST、PUT、DELETE，有 `operationId`（例如 `createItem`），只有一種成功的狀態碼。路徑的每一段是固定的名字或一個參數（`/items/{itemId}`）。GET 和 DELETE 沒有 body，其他的 body 都寫 `required: true`。body 和回應都是 JSON，一律引用 `components/schemas` 裡有名字的 schema；上傳、下載檔案當成缺的技術，先停下來問。
  - 限制只管送進來的資料：改嚴之前存的舊資料照樣讀得到。
  - 更新一律 PUT 送整筆（不做部分更新）；新增與更新成功都回整筆（含新的 `version`）。PUT 的 body 一定有必填的 `version`，也寫 `409`：兩個人同時改時，後存的會被告知，不會蓋掉先存的。蓋掉也沒關係的，在那個操作寫 `x-no-version: 原因`。
- **登入**：契約預設每個 API 都要登入，core 照契約擋，沒帶或不合的 token 回 401。還沒有登入，所以 API 一律寫 `security: []`（公開）；需求要登入、角色或權限時，當成缺的技術，先停下來問。
- **拒絕的狀態碼**：業務拒絕只用 400（欄位錯誤）、404、409（和目前狀態衝突，含唯一鍵衝突、版本對不上、刪到被引用）；不用 422。給使用者看的錯誤文字寫在 ProblemDetails 的 `detail`，用介面語言。沒有登入回 401，文字固定在 core；沒有權限回 403，文字由產品碼寫；405／413／415／429／逾時／5xx 由基礎設施回。
- **業務時區**：`{{BUSINESS_TIME_ZONE}}`（專案常數，不開環境變數）。畫面上的時間依它顯示、輸入也依它解讀；「今天」由 core 依注入的時鐘＋業務時區算，AI 不自己算。
- **介面語言**：預設繁體中文（`zh-TW`）——錯誤文字與 Zod 訊息都用它。

### 測試與驗證

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
{{TEST_ROWS}}

### 共用與工具鏈

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| Monorepo | `pnpm` workspace + `just` | 套件管理與任務入口（`just check` 跑全部檢查）；npm 套件的版本在 `pnpm-workspace.yaml` 的 catalog |
{{TOOLCHAIN_ROWS}}

npm 套件的版本只寫在 `pnpm-workspace.yaml` 的 `catalog`，`package.json` 一律寫 `"catalog:"`（workspace 套件寫 `"workspace:*"`）。加套件用 `pnpm --filter <套件> add <名稱>`，會跳確認，執行前說明加哪個、為什麼；catalog 沒有的，或要換版本，先問使用者。

## 範圍外

### 非目標（不做）
- 登入、發 token、存密碼、角色與權限
- Desktop app
- PWA（Service Worker、離線快取）
- core 之間的遷移工具：換 core 時由契約、Gherkin 和綁定重新產生，不做遷移

### 已設計，之後引入
- 行動端 `apps/mobile`
- BFF：web 自己的一層薄伺服器，和登入一起做，不放業務規則、不碰資料庫

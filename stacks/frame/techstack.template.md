# Phase 0 技術堆疊總結：{{PROJECT_TITLE}}

> 本檔是 `specs/truth/techstack.md` 的初始內容，由 `/specforge:init` 寫入；之後只由 `technical-research` 依需求增修。

## 三個基礎問題的答案（init 已回答，下游 skill 不再逐題必問）

| 問題 | 答案 |
| --- | --- |
| 各端 BDD techstack | {{BDD_ANSWER}} |
| 測試策略 | **E2E**（各端都是，未經使用者改判前不變） |
| 系統有哪些端 | {{ENDS_ANSWER}} |

驗收 feature 的歸屬：{{FEATURE_OWNERSHIP}}

## 技術堆疊總覽

本專案沒有驗證／授權（no auth）：沒有登入、token、密碼與路由保護。

{{END_SECTIONS}}

### 資料

| 類別 | 採用技術 | 用途 |
| --- | --- | --- |
| 資料庫 | `PostgreSQL` | 系統權威狀態 |
| 主鍵 | UUID v7（應用層產生） | 有序主鍵；DB 不設 default |
{{DATA_ROWS}}

### 設計慣例（固定基線，設計 API 與資料時照這些走）

以下做法每個系統都一樣、已寫進模板並由測試或 lint 把關；`/specify`、`/build` 設計 API 與資料時照這些走，不必再問，也不要另立一套。

- **命名**：資料庫一律 snake_case，和 DBML 一致。
- **id／時間／日期**：id 用 UUID v7（應用層產生，DB 不設 default），契約 `format: uuid`。時間一律存 UTC，契約欄位 `format: date-time`、只收 `Z` 結尾；只有日期的值（到期日、生日）用日期型別、契約 `format: date`（TS 維持 `2026-01-31` 字串，不轉 Date）。
- **列舉／數字**：列舉存成文字（不用 PostgreSQL 的 enum 型別），契約只收列出的字串。數字一律寫 `minimum`、`maximum`，整數標 `int32`／`int64`（對應 DBML 的 `int`／`bigint`），`int64` 不超過 2^53−1。金額先不定，第一個需要的功能出現時再定。
- **每張表的固定欄位**：每張表都有 `created_at`、`updated_at`，由基礎設施自動填（取自注入的時鐘，DB 不設 `now()` 預設）。契約有 PUT（會被更新）的表另加 `version`（更新時加一）；唯讀／查找／只增的表不加。
- **關聯與索引**：外鍵預設不連帶刪除，刪到被引用的資料回 409；要連帶刪除在 DBML 的關聯寫明。外鍵、以及列表會用到的篩選／排序欄位，DBML 都要有索引。不可重複的規則用唯一索引；要指出是哪個欄位時，在表定義旁寫明該唯一索引對應哪個請求欄位。
- **分頁**：回多筆的 GET 都分頁，預設 offset：引用契約的共用參數 `Limit`、`Offset`（`components/parameters.yaml`；每頁的預設與上限只改那裡），回 `items`＋`total`（`items` 的 `maxItems` 等於 `Limit` 的上限），排序最後一律加 id；core 有現成的寫法，契約 lint 檢查。cursor 格式（傳 `limit`＋`cursor`，回 `items`＋`nextCursor`）留給第一個需要的功能（例如無限捲動），到時再加程式與契約規則。
- **字串長度**：代碼／短名稱 64、單行文字 255、多行文字 2000、陣列 100；uuid、日期時間等固定格式字串免填。文字欄位一律 `minLength: 1`，單行文字另寫 `pattern: '^\S(.*\S)?$'`（不收空字串、純空白、前後空白）。
- **body**：用 OpenAPI 自然語意——該必填的列進 `required`、選填的可以不送、該可空的寫 `nullable`，請求與回應一致。JSON body 一律引用 `components/schemas` 裡有名字的 schema。請求裡的物件都列出欄位（不用 map 或沒寫欄位的物件，鍵值改成物件陣列）；陣列只放物件、列舉值，或 uuid／日期／日期時間字串，不放 null（其他值包進物件）。參數不寫 `style`、`explode`：陣列寫成重複的名字（`tags=a&tags=b`）。這些契約 lint 都檢查。更新一律 PUT 送整筆（不做部分更新）；新增與更新成功都回整筆（含新的 `version`）。
- **拒絕的狀態碼**：業務拒絕只用 400（欄位錯誤）、404、409（和目前狀態衝突，含唯一鍵衝突、版本對不上、刪到被引用）；不用 422。給使用者看的錯誤文字寫在 ProblemDetails 的 `detail`，用介面語言。401／403 之後接登入時再定；413／415／429／逾時／5xx 由基礎設施回。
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
| 共用套件 | `packages/shared` | Result、assert、ValueOf 等跨 app 的非契約型別與工具 |
| TypeScript | `TypeScript` strict | 共用 `packages/tsconfig` 嚴格設定 |
| 契約 codegen（TS） | `@hey-api/openapi-ts`（`packages/contracts`） | 由 `specs/truth/contracts/openapi.yaml` 生成 TS 型別、client 與 Zod schema，供用 TS 寫的各端共用 |
{{TOOLCHAIN_ROWS}}

## 範圍外

### 非目標（不做）
- 驗證／授權（登入、token、密碼雜湊、路由保護）
- Desktop app
- PWA（Service Worker、離線快取）
- core 之間的遷移工具：換 core 時由契約＋Gherkin/DSL 重新產生，不做遷移

### 已設計，之後引入
- 行動端 `apps/mobile`
- BFF 分層：web／mobile 的 API routes 作薄 BFF，核心業務與 DB 收斂於 `services/core`

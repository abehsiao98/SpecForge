# 後端技術規格：Hono

> 本文件是 `services/core` 的技術細節與資料夾結構。
> 還沒有登入，只預留驗 token；資料庫為 PostgreSQL。

---

## 技術棧

| 類別 | 選型 |
| :--- | :--- |
| Framework | **Hono**（`@hono/node-server`）——Node 直接執行 TS，沒有建置步驟 |
| Architecture | **Vertical Slice Architecture** |
| ORM | **Drizzle ORM + pg**（PostgreSQL）；`drizzle-kit` 產生 migration（`just migration`） |
| DB（測試環境） | 專案自己的 `db-test`（`compose.yaml`），每次測試都重建 |
| 主鍵 | **UUID v7**——`randomUUIDv7()`（`import { randomUUIDv7 } from 'node:crypto'`；全域的 `crypto` 是 Web Crypto，沒有這個函式） |
| 契約 | **`packages/contracts`**——`@hey-api/openapi-ts` 生成的 TS 型別（`@{{PROJECT_NAME}}/contracts`）與 Zod schema（`@{{PROJECT_NAME}}/contracts/zod`），加上每個操作的方法、路徑、schema 和成功狀態碼（`@{{PROJECT_NAME}}/contracts/operations`） |
| Request 驗證 | **契約的 Zod**——骨架的 `operation()` 讀 request 時檢查 |
| 錯誤格式 | **RFC 9457 ProblemDetails**——骨架的 `problem.ts`（`type`／`title` 依狀態碼對照表，`detail` 的固定文字） |
| CORS | **Hono 內建**（`hono/cors`） |
| Rate limit | 骨架內建（`infrastructure/http/rate-limit.ts`）——全域固定時間窗，in-process |
| Linter | **ESLint**（共用 `packages/eslint-config`）+ **Biome** |
| Architecture Guard | **eslint-plugin-boundaries** |
| 功能的測試 | 通用測試碼（`just accept core`），從 API 測；不在這裡寫測試 |
| 基線測試 | **cucumber-js + Hono `app.request()`**，只跑 `specs/baseline/core/` |
| Formatter | **Biome** |
| Logging | **`console`**——每行一個 JSON（`infrastructure/http/trace.ts` 的 `log`） |

---

## 資料夾結構

```text
services/core/
├── src/
│   ├── features/
│   │   └── [Feature]/
│   │       └── [Action]/
│   │           ├── <規則>.ts              # 只有這個 action 用的業務規則（純函式）；沒有規則就不用
│   │           └── route.ts              # export const route: RouteFactory——一個 action 一個檔（auto-discovery）
│   ├── domain/                           # 兩個以上 slice 用的業務規則（純函式）
│   │   └── errors.ts                     # AppError union（not_found／forbidden／conflict／validation）＋建構函式
│   ├── infrastructure/
│   │   ├── db/
│   │   │   ├── client.ts                 # createDatabase(config)：pg Pool（連線池上限、連線與查詢逾時照設定）＋Drizzle（snake_case）；Database、Executor 型別
│   │   │   ├── conflicts.ts              # reportConflictsOn：唯一索引或約束對應的請求欄位
│   │   │   ├── migrate.ts                # applyMigrations(db)：套用 drizzle/ 裡還沒套用的 migration
│   │   │   ├── paging.ts                 # readPage：列表的一頁與總筆數，排序最後加主鍵
│   │   │   ├── rows.ts                   # 每張表的 timestamps、會被 PUT 的表的 versioned（新增、更新時自動填）；updateVersioned
│   │   │   ├── transaction.ts            # inTransaction：回傳 err 或丟例外，寫過的都還原
│   │   │   └── schema/
│   │   │       └── index.ts              # 一張表一個檔（由 /build-product 新增），這裡每張一行匯出
│   │   ├── http/
│   │   │   ├── health.ts                 # /health、/health/ready（資料庫檢查，結果重用 1 秒）
│   │   │   ├── login.ts                  # requireLogin：契約沒寫 security: [] 的路由都要 token
│   │   │   ├── operation.ts              # operation(id, handler)：照契約做一個操作——方法、路徑、輸入檢查、回應的欄位與狀態碼都從契約來
│   │   │   ├── problem.ts                # problemResponse／appErrorResponse／conflictResponse：ProblemDetails（型別取自 contracts）＋固定文字
│   │   │   ├── respond.ts                # fit：回應只留契約的欄位，時間與 null 寫成契約的樣子（operation() 用）
│   │   │   ├── request-log.ts            # 每個請求：追蹤編號、X-Request-Id、一行 log
│   │   │   ├── security-headers.ts       # security.md §3 標頭＋CSP；HSTS；預設 no-store
│   │   │   ├── rate-limit.ts             # 全域粗上限＋429 ProblemDetails＋Retry-After
│   │   │   ├── too-large.ts              # 送來的資料太大：收完剩下的才回 413
│   │   │   ├── trace.ts                  # traceIdOf(c)：這個請求的追蹤編號；log(level, fields)：一行 JSON
│   │   │   └── validate.ts               # 照契約讀、檢查 path／query／body（operation() 用）
│   │   ├── routing/
│   │   │   ├── types.ts                  # AppDeps、RouteFactory
│   │   │   └── register-routes.ts        # 掃描 features/*/*/route.ts 並掛載
│   │   └── time/
│   │       └── clock.ts                  # Clock：now()、today()（業務時區的日期）；systemClock
│   ├── app.ts                            # createApp(deps)：Tier 1 管線（log、標頭、CORS、限流、body 上限、逾時）＋健康檢查＋auto-discovery（不手動掛路由）
│   ├── config.ts                         # loadConfig(env)：環境變數經 Zod 驗證；BUSINESS_TIME_ZONE
│   └── server.ts                         # 進入點：loadConfig → createDatabase → createApp → serve
├── tests/
│   ├── support/
│   │   ├── world.ts                      # AppWorld：app、db、response、now（app 的時鐘讀它）
│   │   ├── hooks.ts                      # TZ=UTC；BeforeAll：確認沒漏產 migration、重建 `db-test`＋套用 migration；Before：清表＋新 app；AfterAll：關閉
│   │   ├── clock.steps.ts                # 「現在時間是 "yyyy-MM-dd HH:mm"」
│   │   ├── login.ts                      # 測試用的 token
│   │   └── database.ts                   # schemaIsMigrated、truncateAllTables
│   ├── smoke/                            # 基線（specs/baseline/core）的步驟：資安、時鐘、資料慣例、時間與版本
│   ├── acceptance-host.ts                # 通用測試碼用它啟動 core、換資料庫和設定時間
│   └── mutation.ts                       # `just mutate` 用它改壞 core 的程式
├── drizzle/                              # migration（`just migration <名稱>` 產生；手改要使用者同意）
├── cucumber.json                         # 只跑基線 specs/baseline/core/
├── drizzle.config.ts
├── eslint.config.mjs                     # 一行，轉出 eslint.rules.ts
├── eslint.rules.ts                       # 共用規則、各處的禁令（lint 訊息寫了原因）與 boundaries
├── biome.json
├── tsconfig.json
└── package.json
```

### Route Auto-Discovery（`route.ts`）

- 每個 action 一個檔 `src/features/<Feature>/<Action>/route.ts`，`export const route: RouteFactory`，即 `(deps: AppDeps) => Operation`：回傳 `operation('<operationId>', handler)`。方法與路徑從契約來，所以契約裡沒有的路由寫不出來；兩個 slice 做同一個操作時啟動失敗。
- `createApp` 啟動時掃描 `src/features/`，只認恰好兩層深的 `route.ts`（更淺、更深的都不掛），固定的路徑（`/items/summary`）掛在有參數的（`/items/{id}`）前面。**新增 feature 時只需加檔案，不需修改 `app.ts`**；平行實作的 slice 也不會搶改同一個檔。
- 掃到的 `route.ts` 沒有 export 名為 `route` 的函式時啟動失敗，訊息指出是哪個檔：``<Feature>/<Action>/route.ts: expected `export const route: RouteFactory` ``。
- 依賴（`config`、`db`、`clock`）經 `deps` 傳入；slice 不 import `server.ts`，也不自建連線。
- slice 不用 `new Hono()`、不掛 middleware（型別檢查會擋）：每個請求都要的放在 `app.ts`，只給某個操作的寫在它的 handler 裡。`c.notFound()` 回 app 的 404。

---

### 職責怎麼分

- **`route.ts`** 只讀輸入、讀寫資料庫、回應。
- **業務規則**（要判斷或計算的）寫成不碰資料庫與 `c` 的純函式：只有這個 action 用就放同一個資料夾，兩個以上的 slice 用才放 `src/domain/`。
- 沒有規則要判斷、只讀寫一筆的，全部寫在 `route.ts` 就好。

---

### 重要架構注意事項（地雷）

以下都已在骨架實作。寫法以 `services/core` 內的實際檔案為準；本文只記原則與地雷，不重抄程式碼。

- **Node 直接執行 TS**：`node src/server.ts` 直接跑，沒有建置步驟：Node 不讀 tsconfig，所以不用它的 `paths`，要別名用 `package.json` 的 `imports`。
- **開發執行**：`pnpm --filter core dev`（`node --watch`）。`.env` 由 Node 內建的 `--env-file-if-exists` 載入，不用 dotenv。
- **契約改了要重產 `packages/contracts/dist`**：改到 `specs/truth/contracts/` 後跑 `just lint-contracts` 與 `just generate`；`pnpm install`（根目錄的 `postinstall`）與 `just check` 也會重產。core 讀的是 `dist`：沒重產就只跑單項檢查，會拿到舊的型別與 Zod。
- **Zod schema 不用自己拿**：`operation()` 從契約拿這個操作的。型別（`Item`、`ProblemDetails`…）以 `import type` 從 `@{{PROJECT_NAME}}/contracts` 取。
- **資料庫結構只由 migration 建立**：改了 `src/infrastructure/db/schema/` 就跑 `just migration <名稱>`，產生 `drizzle/` 裡的 SQL，接著列出這次 migration 裡刪改資料或要先處理舊資料的寫法（只列出、不擋）。測試的 `BeforeAll` 先比對 schema 與最後一個 migration，有還沒產 migration 的變更就失敗，再套用 migration；開發環境啟動時（`server.ts`，`NODE_ENV=development`）也套用。測試用 `compose.yaml` 的 `db-test`，每次重建；通用測試和 web 的基線也用它，所以同一台電腦一次只跑一種測試。drizzle-kit 分不出改名還是刪了再加時會停下來問；沒有終端機時只印錯誤、不寫檔，結束碼仍是 0。這種變更分兩次做（先刪、產 migration，再加、產 migration）；要保留資料的改名，請使用者在終端機執行 `just migration`。
- **每個 scenario 一個新 app**：`Before` 先清空 public schema 的所有資料表，再用 `createApp` 建新 app，以 `app.request()` 在程式內打 API。限流計數因此不跨 scenario 累積。`createApp` 把 `rows.ts` 填時間用的時鐘換成傳入的 `clock`，整個程序只有一個：step 裡另建 app 時傳 `this.clock`。
- **World**：step 透過 `this.app` 發請求、`this.db`（Drizzle）驗 DB 權威狀態、`this.response` 取最後一個回應。欄位型別含 `undefined`，先用 `assert.ok(…)`（`node:assert/strict`）確認再用。step 與 hook 寫成 `function (this: AppWorld) { … }`：箭頭函式拿不到 `this`。只有基線用，都受保護。
- **登入照契約擋**（`infrastructure/http/login.ts`）：契約沒寫 `security: []` 的路由就要 token，契約裡沒有的也要；`route.ts` 不自己驗。誰在操作，用 `userIdOf(c)` 拿；公開的 API 不讀是誰在操作：帶了 token 也不一定會驗。沒有權限回 `forbidden(…)`。token 用 `JWT_KEY` 驗，development 和 test 有寫死的值，production 不收那個值；沒設時沒有一個 token 算數。
- **`NODE_ENV` 未設時等於 `production`**：`pnpm dev` 從 `.env.development` 設成 `development`，連線字串和登入金鑰才有 dev 預設值。部署漏設時不會收開發用的金鑰；缺 `DATABASE_URL` 時啟動即失敗。HSTS 也只在 production 送出。

#### 聚焦執行

一個功能：`just accept core <功能>`，好幾個接在後面。基線：`just test-core`。

`focus` profile 不含 `paths`，只跑命令列給的路徑；未定義或 pending 的 step 一律算失敗（`strict`）。

---

## 資安守護

> 共用的資安規範見 security.md；以下是這個 stack 的做法。

### 模板已做

以下都做在受保護的檔案裡，功能裡不要再做：

- 安全標頭、CSP、HSTS（只在 production）、回應預設 `no-store`：`infrastructure/http/security-headers.ts`。
- 錯誤一律回 ProblemDetails（security.md §6）；未預期的錯誤回 500、不帶例外訊息、寫進 log：`infrastructure/http/problem.ts`、`app.ts` 的 `onError`／`notFound`。
- 輸入驗證：path 與 query 先檢查、再檢查 body，失敗回 400，`errors` 的 key 是欄位路徑，值是契約 `x-messages` 寫的提示；契約沒有的欄位也拒絕；單行文字已去掉前後空白，path／query 的值照契約轉成數字、布林：`infrastructure/http/validate.ts`。
- 回應只送契約列出的欄位，不檢查長度、範圍與 `pattern`：限制改嚴之前存的舊資料照樣讀得到：`infrastructure/http/respond.ts`。
- 沒登入回 401、驗 token：`infrastructure/http/login.ts`。
- 唯一鍵、外鍵與版本衝突回 409：`app.ts` 的 `onError`、`infrastructure/db/conflicts.ts`、`rows.ts`。
- 追蹤編號、`X-Request-Id`、每個請求一行 log：`infrastructure/http/request-log.ts`、`trace.ts`。
- `/health`、`/health/ready`：`infrastructure/http/health.ts`。
- CORS 白名單（`CORS_ORIGIN`）、body 上限 1MB（`BODY_LIMIT_BYTES`）、全域限流每秒 100（`RATE_LIMIT_PER_SECOND`）、每個請求逾時 30 秒（`REQUEST_TIMEOUT_SECONDS`）：`app.ts`、`infrastructure/http/rate-limit.ts`。
- 資料庫連線池上限 10（`DATABASE_POOL_MAX`）、連線逾時 15 秒（`DATABASE_CONNECT_TIMEOUT_SECONDS`）、查詢逾時 30 秒（`DATABASE_QUERY_TIMEOUT_SECONDS`）：`infrastructure/db/client.ts`。
- 只聽 `127.0.0.1`，讓區網上的手機連 dev server 時設 `HOST=0.0.0.0`：`config.ts`。

### `/build-product` 產出時必須遵守

- 每個 action 一個 `src/features/<Feature>/<Action>/route.ts`（auto-discovery，**禁止修改 `app.ts` 掛載路由**）。
- 做一個操作：`operation('createItem', async ({ c, params, query, body, answer }) => …)`（`infrastructure/http/operation.ts`）。
  - `params`（路徑）、`query`、`body` 已經照契約檢查過：值已轉型、套好預設值、去掉單行文字的前後空白，不自己再檢查一次長度、範圍。
  - 成功一律 `return answer(value)`，沒有 body 的寫 `answer()`：狀態碼與欄位從契約來。資料表的列直接傳，時間與 null 它會處理；只有日期的值用字串（`date()` 欄位就是），傳 `Date` 會回 500。
  - `c` 只用來設標頭、回 404 和拒絕，不從它讀輸入。
- 回應預設 `no-store`：能快取的回應先 `c.header('Cache-Control', …)` 再 `answer`。錯誤回應要帶標頭時（例如 429 的 `Retry-After`），一樣先 `c.header(…)`，再 `return problemResponse(…)`。
- 列表用 `readPage(db, table, query, { where, orderBy })`（`infrastructure/db/paging.ts`）：`limit`／`offset`（契約的共用參數）已由契約驗證、給預設值，排序最後加主鍵，回 `{ items, total }`。join 多表的列表自己寫查詢，排序最後一樣加主鍵。
- 要回給使用者的業務拒絕（找不到、狀態衝突、欄位錯誤）是值，不是例外：service 回 `Result<T, AppError>`（`@{{PROJECT_NAME}}/shared/result`＋`src/domain/errors.ts`），路由以 `appErrorResponse(c, error)` 轉成 ProblemDetails；只有未預期的錯誤才 throw（由 `onError` 回 500），該有值卻沒有的用 `assertDefined`。`AppError` 的 `message` 就是回應的 `detail`，給使用者看：用介面語言寫（security.md §6）。
- 資料庫的錯誤不轉成 `AppError`：唯一鍵、外鍵衝突由 `onError` 回 409，其餘回 500。不用 `tryCatchAsync` 包：包了 `onError` 就找不到原本的錯誤。唯一性也不先查再新增。
- 唯一鍵衝突要指出欄位時（例如「email 已被使用」），在資料表的 schema 檔、表的旁邊寫明唯一索引對應的請求欄位（契約的欄位名）：`reportConflictsOn(users, { users_email_unique: 'email' })`（`infrastructure/db/conflicts.ts`；索引用 `uniqueIndex('users_email_unique')` 明寫名稱；表上沒有這個名稱，app 載入時就停下）。
- 新增時引用的資料不存在，外鍵衝突一樣回 409；驗收要求回 404 時，先查它存不存在再新增。
- 資料表：一張表一個 `src/infrastructure/db/schema/<表>.ts`，`schema/index.ts` 加一行匯出。`pgTable('<DBML 的表名>', { … })`，欄位寫 camelCase 的 key、不寫欄位名稱（資料庫是 snake_case）。每張表 `...timestamps`，契約有 PUT 的再 `...versioned`（`infrastructure/db/rows.ts`）：新增、更新時自動填（時間取自 app 的時鐘），slice 不寫。時間欄位 `timestamp({ withTimezone: true })`，只有日期的用 `date()`（字串）。列舉存文字：`text({ enum: [...] })`。契約的物件整個存起來時寫 `jsonb().$type<z.output<typeof zAddress>>()`，不用契約的 `Address` 型別：沒填的選填欄位它收不下。每個外鍵都要有以它開頭的索引（`index().on(t.orderId)`，基線會查）。外鍵預設不連帶刪除，刪除還被引用的資料回 409；DBML 的關聯寫明連帶刪除時寫 `.references(() => carts.cartId, { onDelete: 'cascade' })`。
- 更新（PUT）：`body` 裡沒送的選填欄位是 `null`，存檔時清掉（Drizzle 的 `set` 跳過 `undefined`，舊值會留著）。`updateVersioned(db, table, params.id, body.version, body)` 回傳存檔後的整筆（`version` 已經加一）；`params.id` 是這張表主鍵的值（主鍵叫 `product_id` 也行）；沒有這筆回 `undefined`（slice 回 404）；版本已經不是最新時 `onError` 回 409，驗收寫了提示原文的，放在最後一個參數：`updateVersioned(…, body, '這筆資料已經被別人改過')`，不用自己先比對版本。body 裡的主鍵與時間不會寫進去。有 `version` 的表，改一筆都用它：app 自己的修改（例如付款後改狀態）帶讀到的 `version`。只改到子列（DBML 裡隨父層更新、沒有 `version` 的表，例如 `cart_items`）時，在同一個交易裡一樣對父層呼叫 `updateVersioned`（`values` 可以是 `{}`）：父層的版本照樣檢查、加一。一次更新多筆照常 `db.update(table).set(…).where(…)`，時間與版本一樣自動更新。
- Drizzle 的寫法：只 select 需要的欄位；篩選與分頁寫在查詢裡，不 select 整批再用 JS 篩；篩選條件不在欄位上包函式（`lower(name) = …`、日期轉型），以免索引失效；多筆用一個查詢讀寫（`inArray`、`values([...])`），`just accept core` 會把資料變多，比查詢次數和讀回的筆數；多次寫入要一起成功或一起取消的，用 `inTransaction(db, async (tx) => …)`（`infrastructure/db/transaction.ts`），回傳 `err(…)` 時寫過的會全部還原；交易只包資料庫的變更，呼叫外部服務、寄通知、耗時的計算放在交易外面；數量的增減（例如庫存夠才扣）用一個帶條件的 `update … where`，看 `returning()` 的筆數，不讀出來再寫回。
- 設定只經 `loadConfig` 取得，從 `deps.config` 讀：新設定加進 `config.ts` 的 schema（它放資安預設值，受保護，改時會跳確認）。
- 呼叫外部服務用 `fetch`，位址直接寫在呼叫裡、主機取自設定：``fetch(`${config.payUrl}/orders/${id}`)``（G-3）。
- 讀寫檔案：``readFile(join(config.uploadFolder, basename(name)))``，或寫死的檔名（G-9）。
- 時間從 `deps.clock` 拿：`clock.now()`；業務上的「今天」用 `clock.today()`（業務時區的日期 `YYYY-MM-DD`，techstack.md）。service 要時間就把 `clock` 當參數收。基線的測試用「現在時間是 "2026-01-31 09:30"」（業務時區）設定時間，功能的測試由綁定的 `clock` 設定；沒設的停在 2000-01-01 00:00 UTC。
- 要記 log 用 `log(level, fields)`（`infrastructure/http/trace.ts`），帶 `traceId: traceIdOf(c)`；不帶密鑰、token、連線字串（G-5）與資料值。

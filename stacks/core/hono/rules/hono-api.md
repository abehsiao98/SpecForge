# 後端技術規格：Hono

> 本文件是 `services/core` 的技術細節與資料夾結構。
> 本專案無驗證／授權（no auth）；資料庫為 PostgreSQL。

---

## 技術棧

| 類別 | 選型 |
| :--- | :--- |
| Framework | **Hono**（`@hono/node-server`）——Node 直接執行 TS，沒有建置步驟 |
| Architecture | **Vertical Slice Architecture** |
| ORM | **Drizzle ORM + pg**（PostgreSQL）；`drizzle-kit` 產生 migration（`just migration`） |
| DB（測試環境） | **@testcontainers/postgresql**——映像讀專案根目錄的 `compose.yaml` |
| 主鍵 | **UUID v7**——`randomUUIDv7()`（`import { randomUUIDv7 } from 'node:crypto'`；全域的 `crypto` 是 Web Crypto，沒有這個函式） |
| 契約 | **`packages/contracts`**——`@hey-api/openapi-ts` 生成的 TS 型別（`@{{PROJECT_NAME}}/contracts`）與 Zod schema（`@{{PROJECT_NAME}}/contracts/zod`） |
| Request 驗證 | **`@hono/standard-validator`**——骨架包成 `validate()`，搭配契約的 Zod |
| 錯誤格式 | **RFC 9457 ProblemDetails**——骨架的 `problem.ts`（`type`／`title` 依狀態碼對照表，`detail` 的固定文字） |
| CORS | **Hono 內建**（`hono/cors`） |
| Rate limit | 骨架內建（`infrastructure/http/rate-limit.ts`）——全域固定時間窗，in-process |
| Linter | **ESLint**（共用 `packages/eslint-config`）+ **Biome** |
| Architecture Guard | **eslint-plugin-boundaries** |
| BDD Acceptance | **cucumber-js + Hono `app.request()`** |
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
│   │   └── errors.ts                     # AppError union（not_found／conflict／validation）＋建構函式
│   ├── infrastructure/
│   │   ├── db/
│   │   │   ├── client.ts                 # createDatabase(config)：pg Pool（連線池上限、連線與查詢逾時照設定）＋Drizzle（snake_case）；Database、Executor 型別
│   │   │   ├── conflicts.ts              # reportConflictsOn：唯一索引或約束對應的請求欄位
│   │   │   ├── migrate.ts                # applyMigrations(db)：套用 drizzle/ 裡還沒套用的 migration
│   │   │   ├── paging.ts                 # readPage：列表的一頁與總筆數，排序最後加主鍵
│   │   │   ├── rows.ts                   # 每張表的 timestamps、會被 PUT 的表的 versioned（新增、更新時自動填）；updateVersioned
│   │   │   └── schema/
│   │   │       └── index.ts              # 一張表一個檔（由 /build-product 新增），這裡每張一行匯出
│   │   ├── http/
│   │   │   ├── health.ts                 # /health、/health/ready（資料庫檢查，結果重用 1 秒）
│   │   │   ├── problem.ts                # problemResponse／appErrorResponse／conflictResponse：ProblemDetails（型別取自 contracts）＋固定文字
│   │   │   ├── respond.ts                # respond(c, schema, value)／noContent(c)：回應只經契約的 schema 送出
│   │   │   ├── request-log.ts            # 每個請求：追蹤編號、X-Request-Id、一行 log
│   │   │   ├── security-headers.ts       # security.md §3 標頭＋CSP；HSTS；預設 no-store
│   │   │   ├── rate-limit.ts             # 全域粗上限＋429 ProblemDetails＋Retry-After
│   │   │   ├── trace.ts                  # traceIdOf(c)：這個請求的追蹤編號；log(level, fields)：一行 JSON
│   │   │   └── validate.ts               # validate(target, schema)：讀 request 輸入的唯一方式；replacement(schema)：PUT 的 body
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
│   │   ├── hooks.ts                      # TZ=UTC；BeforeAll：確認沒漏產 migration、PostgreSQL container＋套用 migration；Before：清表＋新 app；AfterAll：關閉
│   │   ├── clock.steps.ts                # 「現在時間是 "yyyy-MM-dd HH:mm"」
│   │   └── database.ts                   # schemaIsMigrated、postgresImage（讀 compose.yaml）、truncateAllTables
│   ├── smoke/                            # 基線（specs/baseline/core）的步驟：資安、時鐘、資料慣例、時間與版本
│   └── steps/                            # /build-product 的 step definitions
├── drizzle/                              # migration（`just migration <名稱>` 產生；手改要使用者同意）
├── cucumber.json                         # default：truth features＋資安基線；focus：只跑命令列給的路徑
├── drizzle.config.ts
├── eslint.config.mjs                     # 一行，轉出 eslint.rules.ts
├── eslint.rules.ts                       # 共用規則、各處的禁令（lint 訊息寫了原因）與 boundaries
├── biome.json
├── tsconfig.json
└── package.json
```

### Route Auto-Discovery（`route.ts`）

- 每個 action 一個檔 `src/features/<Feature>/<Action>/route.ts`，`export const route: RouteFactory`，即 `(deps: AppDeps) => Hono`：回傳只掛這個 action 的 Hono 子路由，完整路徑寫在子路由上（例：`new Hono().post('/items', …)`）。
- `createApp` 啟動時掃描 `src/features/`，只認恰好兩層深的 `route.ts`（更淺、更深的都不掛），依路徑排序後以 `app.route('/', …)` 掛上。**新增 feature 時只需加檔案，不需修改 `app.ts`**；平行實作的 slice 也不會搶改同一個檔。
- 掃到的 `route.ts` 沒有 export 名為 `route` 的函式時啟動失敗，訊息指出是哪個檔：``<Feature>/<Action>/route.ts: expected `export const route: RouteFactory` ``。
- 依賴（`config`、`db`、`clock`）經 `deps` 傳入；slice 不 import `server.ts`，也不自建連線。
- **子路由不呼叫 `.use()`／`.onError()`／`.notFound()`**：每個子路由都掛在 `/`，子路由註冊的 middleware 會套到之後掛上的每個 slice 與 404，錯誤處理也會繞過 app 的 ProblemDetails（lint 擋）。只給某條路由的 middleware 直接寫在該路由上：`.post('/items', mw, validate('json', …), handler)`。handler 內的 `c.notFound()` 照常可用（回 app 的 404）。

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
- **Zod schema 從 `@{{PROJECT_NAME}}/contracts/zod` 取，不另寫**。命名：
  - components 的 schema：`z<Schema>`（例：`zItem`、`zProblemDetails`）；
  - operation 的請求：`z<OperationId>Body`／`z<OperationId>Path`／`z<OperationId>Query`（例：`zCreateItemBody`、`zGetItemPath`、`zGetItemQuery`）；
  - operation 的回應：`z<OperationId>Response`。

  型別（`Item`、`ProblemDetails`…）以 `import type` 從 `@{{PROJECT_NAME}}/contracts` 取。
- **資料庫結構只由 migration 建立**：改了 `src/infrastructure/db/schema/` 就跑 `just migration <名稱>`，產生 `drizzle/` 裡的 SQL，接著列出這次 migration 裡刪改資料或要先處理舊資料的寫法（只列出、不擋）。測試的 `BeforeAll` 先比對 schema 與最後一個 migration，有還沒產 migration 的變更就失敗，再套用 migration；開發環境啟動時（`server.ts`，`NODE_ENV=development`）也套用。測試的 PostgreSQL 映像讀 `compose.yaml`，和 `just dev` 同一版。drizzle-kit 分不出改名還是刪了再加時會停下來問；沒有終端機時只印錯誤、不寫檔，結束碼仍是 0。這種變更分兩次做（先刪、產 migration，再加、產 migration）；要保留資料的改名，請使用者在終端機執行 `just migration`。
- **每個 scenario 一個新 app**：`Before` 先清空 public schema 的所有資料表（通用查詢，`/build-product` 加表不必補 TRUNCATE），再用 `createApp` 建新 app，以 `app.request()` 在程式內打 API。限流計數因此不跨 scenario 累積。`createApp` 把 `rows.ts` 填時間用的時鐘換成傳入的 `clock`，整個程序只有一個：step 裡另建 app 時傳 `this.clock`。
- **World**：step 透過 `this.app` 發請求、`this.db`（Drizzle）驗 DB 權威狀態、`this.response` 取最後一個回應。欄位型別含 `undefined`，先用 `assert.ok(…)`（`node:assert/strict`）確認再用。step 與 hook 寫成 `function (this: AppWorld) { … }`：箭頭函式拿不到 `this`；step 檔放 `tests/steps/`。
- **`NODE_ENV` 未設時等於 `development`**：dev 預設值（DB 連線字串、CORS origin）只供本機。部署必須設 `NODE_ENV=production` 與 `DATABASE_URL`（production 缺 `DATABASE_URL` 時啟動即失敗）；HSTS 也只在 production 送出。

#### 聚焦執行（cucumber-js）

在 `services/core` 下執行（根目錄則用 `pnpm --filter core exec cucumber-js …`）；路徑相對於 `services/core`。

| 範圍 | 指令 |
| :--- | :--- |
| 全部 | `pnpm test:bdd`（根目錄：`pnpm --filter core test:bdd` 或 `just test-core`） |
| 單一模組 | `pnpm exec cucumber-js -p focus ../../specs/truth/features/core/<模組>/` |
| 單一 Feature | `pnpm exec cucumber-js -p focus <feature 檔路徑>` |
| 單一 Scenario | `pnpm exec cucumber-js --name "<名稱>"` |

`focus` profile 不含 `paths`，只跑命令列給的路徑；未定義或 pending 的 step 一律算失敗（`strict`）。

---

### Slice 隔離規則

- 每個 Slice（`src/features/<Feature>/`）只能引用 `src/domain/`、`src/infrastructure/`、`@{{PROJECT_NAME}}/contracts`（生成物，唯讀）與 `@{{PROJECT_NAME}}/shared`，**嚴禁跨 Slice 直接引用**。
- `eslint-plugin-boundaries`（`eslint.rules.ts`）隨 `pnpm --filter core lint` 驗證這些規則：
  1. feature 切片互不引用（以切片名比對）；
  2. `src/domain` 不依賴 `src/infrastructure`，兩者也都不依賴 feature：不然兩個切片會經過共用的程式連在一起；
  3. `src/domain` 不用框架與資料庫套件，slice 不用 `config.ts`、`app.ts`，也不自建連線：要用到的由外面傳入；
  4. 正式程式只放 `src/features/`、`src/domain/`、`src/infrastructure/`：放到別的資料夾，規則就檢查不到；
  5. 產品碼（features、domain、infrastructure 與 `src/` 根下的 `app.ts` 等）不依賴 `tests/`。

---

## 資安守護

> 共用的資安規範見 security.md；以下是這個 stack 的做法。

### 模板已做

以下都做在受保護的檔案裡，功能裡不要再做：

- 安全標頭、CSP、HSTS（只在 production）、回應預設 `no-store`：`infrastructure/http/security-headers.ts`。
- 錯誤一律回 ProblemDetails（security.md §6）；未預期的錯誤回 500、不帶例外訊息、寫進 log：`infrastructure/http/problem.ts`、`app.ts` 的 `onError`／`notFound`。
- 輸入驗證：失敗回 400，`errors` 的 key 是欄位路徑；path／query 的值照契約轉成數字、布林：`infrastructure/http/validate.ts`。
- 回應只送契約列出的欄位：`infrastructure/http/respond.ts`。
- 唯一鍵、外鍵與版本衝突回 409：`app.ts` 的 `onError`、`infrastructure/db/conflicts.ts`、`rows.ts`。
- 追蹤編號、`X-Request-Id`、每個請求一行 log：`infrastructure/http/request-log.ts`、`trace.ts`。
- `/health`、`/health/ready`：`infrastructure/http/health.ts`。
- CORS 白名單（`CORS_ORIGIN`）、body 上限 1MB（`BODY_LIMIT_BYTES`）、全域限流每秒 100（`RATE_LIMIT_PER_SECOND`）、每個請求逾時 30 秒（`REQUEST_TIMEOUT_SECONDS`）：`app.ts`、`infrastructure/http/rate-limit.ts`。
- 資料庫連線池上限 10（`DATABASE_POOL_MAX`）、連線逾時 15 秒（`DATABASE_CONNECT_TIMEOUT_SECONDS`）、查詢逾時 30 秒（`DATABASE_QUERY_TIMEOUT_SECONDS`）：`infrastructure/db/client.ts`。
- 只聽 `127.0.0.1`，讓區網上的手機連 dev server 時設 `HOST=0.0.0.0`：`config.ts`。

### `/build-product` 產出時必須遵守

- 每個 action 一個 `src/features/<Feature>/<Action>/route.ts`（auto-discovery，**禁止修改 `app.ts` 掛載路由**）。
- 所有 request 輸入（body、path、query）都經 `validate()`，只讀 `c.req.valid(...)`（讀 `c.req.json()`、`param()`、`query()` 這類沒驗證的由 lint 擋）；schema 取自 `@{{PROJECT_NAME}}/contracts/zod`，直接用生成的，path／query 不自己轉型（引用 `zod` 由 lint 擋）。
- 回應用 `respond(c, z<OperationId>Response, value)`（新增傳 `201`），沒有 body 的成功用 `noContent(c)`（`infrastructure/http/respond.ts`）；資料表的列直接傳，時間與 null 它會處理。直接用 `c.json`、`c.body`、`c.text`、`new Response` 由 lint 擋。
- 回應預設 `no-store`：能快取的回應先 `c.header('Cache-Control', …)` 再 `respond`。錯誤回應要帶標頭時（例如 401 的 `WWW-Authenticate`），一樣先 `c.header(…)`，再 `return problemResponse(c, 401)`；不丟 `HTTPException`：`onError` 不帶它的標頭。
- 列表用 `readPage(db, table, c.req.valid('query'), { where, orderBy })`（`infrastructure/db/paging.ts`）：`limit`／`offset`（契約的共用參數）已由契約驗證、給預設值，排序最後加主鍵，回 `{ items, total }`。join 多表的列表自己寫查詢，排序最後一樣加主鍵。
- 要回給使用者的業務拒絕（找不到、狀態衝突、欄位錯誤）是值，不是例外：service 回 `Result<T, AppError>`（`@{{PROJECT_NAME}}/shared/result`＋`src/domain/errors.ts`），路由以 `appErrorResponse(c, error)` 轉成 ProblemDetails；只有未預期的錯誤才 throw（由 `onError` 回 500），該有值卻沒有的用 `assertDefined`。`features/`、`domain/` 裡的 `throw new Error` 與 `catch` 由 lint 擋：第三方的例外用 `tryCatchAsync` 轉。`AppError` 的 `message` 就是回應的 `detail`，給使用者看：用介面語言寫（security.md §6）。
- 資料庫的錯誤不轉成 `AppError`：唯一鍵、外鍵衝突由 `onError` 回 409，其餘回 500。不用 `tryCatchAsync` 包：包了 `onError` 就找不到原本的錯誤。唯一性也不先查再新增。
- 唯一鍵衝突要指出欄位時（例如「email 已被使用」），在資料表的 schema 檔、表的旁邊寫明唯一索引對應的請求欄位（契約的欄位名）：`reportConflictsOn(users, { users_email_unique: 'email' })`（`infrastructure/db/conflicts.ts`；索引用 `uniqueIndex('users_email_unique')` 明寫名稱；表上沒有這個名稱，app 載入時就停下）。
- 新增時引用的資料不存在，外鍵衝突一樣回 409；驗收要求回 404 時，先查它存不存在再新增。
- 子路由不呼叫 `.use()`／`.onError()`／`.notFound()`；只給某條路由的 middleware 寫在該路由上（見〈Route Auto-Discovery〉）。
- 不用 `sql.raw`（G-7）；查詢走 Drizzle 的 query builder 或 `sql` 樣板（值自動參數化）。`db.execute()` 只接 `` sql`…` `` 樣板，不接字串。
- 資料表：一張表一個 `src/infrastructure/db/schema/<表>.ts`，`schema/index.ts` 加一行匯出。`pgTable('<DBML 的表名>', { … })`，欄位寫 camelCase 的 key、不寫欄位名稱（資料庫是 snake_case）。每張表 `...timestamps`，契約有 PUT 的再 `...versioned`（`infrastructure/db/rows.ts`）：新增、更新時自動填（時間取自 app 的時鐘），slice 不寫；schema 檔裡自己寫這三個欄位（用它們的 key 或欄位名稱）、讀時鐘，都由 lint 擋。時間欄位 `timestamp({ withTimezone: true })`，只有日期的用 `date()`（字串）。列舉存文字：`text({ enum: [...] })`（`pgEnum` 由 lint 擋）。每個外鍵都要有以它開頭的索引（`index().on(t.orderId)`，基線會查）。外鍵預設不連帶刪除，刪除還被引用的資料回 409；DBML 的關聯寫明連帶刪除時寫 `.references(() => carts.cartId, { onDelete: 'cascade' })`。
- 更新（PUT）：body 用 `validate('json', replacement(z<OperationId>Body))`：沒送的選填欄位是 `null`，存檔時清掉（Drizzle 的 `set` 跳過 `undefined`，舊值會留著；沒用 `replacement` 的 PUT 由 lint 擋）。`updateVersioned(db, table, id, body.version, body)` 回傳存檔後的整筆（`version` 已經加一）；`id` 是這張表主鍵的值（主鍵叫 `product_id` 也行）；沒有這筆回 `undefined`（slice 回 404）；版本已經不是最新時 `onError` 回 409。body 裡的主鍵與時間不會寫進去。有 `version` 的表，改一筆都用它：app 自己的修改（例如付款後改狀態）帶讀到的 `version`。只改到子列（DBML 裡隨父層更新、沒有 `version` 的表，例如 `cart_items`）時，在同一個交易裡一樣對父層呼叫 `updateVersioned`（`values` 可以是 `{}`）：父層的版本照樣檢查、加一。一次更新多筆照常 `db.update(table).set(…)`，時間與版本一樣自動更新。
- 交易用 `db.transaction(async (tx) => …)`，callback 寫在呼叫裡、裡面只用 `tx`（傳函式名稱、用 `db` 都由 lint 擋），也不在 `sql` 裡寫 BEGIN／COMMIT（lint 擋）。
- Drizzle 的寫法：只 select 需要的欄位；篩選與分頁寫在查詢裡，不 select 整批再用 JS 篩；篩選條件不在欄位上包函式（`lower(name) = …`、日期轉型），以免索引失效；多筆用一個查詢讀寫（`inArray`、`values([...])`），不在迴圈裡逐筆查（迴圈裡的 `await` 與 `Promise.all` 配 `map` 由 lint 擋）；交易只包資料庫的變更，呼叫外部服務、寄通知、耗時的計算放在交易外面；數量的增減（例如庫存夠才扣）用一個帶條件的 `update … where`，看 `returning()` 的筆數，不讀出來再寫回。
- 設定只經 `loadConfig` 取得，從 `deps.config` 讀：新設定加進 `config.ts` 的 schema（它放資安預設值，受保護，改時會跳確認）。`src/` 裡讀 `process.env` 由 lint 擋（`server.ts` 例外，它把環境變數交給 `loadConfig`）。
- 時間從 `deps.clock` 拿：`clock.now()`；業務上的「今天」用 `clock.today()`（業務時區的日期 `YYYY-MM-DD`，techstack.md）。`features/`、`domain/` 裡讀系統時間（`Date.now()`、不帶參數的 `new Date()`、`Temporal.Now`）由 lint 擋；service 要時間就把 `clock` 當參數收。驗收提到時間時，用「現在時間是 "2026-01-31 09:30"」（業務時區）設定；沒設的 scenario 停在 2000-01-01 00:00 UTC。
- 要記 log 用 `log(level, fields)`（`infrastructure/http/trace.ts`），帶 `traceId: traceIdOf(c)`；不帶密鑰、token、連線字串（G-5）與資料值。
- 若設定 `Set-Cookie`，必須符合 security.md §2 Cookie 規範。

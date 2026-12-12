# 後端技術規格：Hono（Node 26）

> 本文件是 core 選 Hono 時 `services/core` 的技術細節與資料夾結構（core 選 .NET 時見 [dotnet-api.md](./dotnet-api.md)）。
> 本專案無驗證／授權（no auth）；資料庫為 PostgreSQL。
> 程式碼約束見 [typescript.md](./typescript.md)；語法以 Context7 查到的最新文件為準。

---

## 技術棧

| 類別 | 選型 |
| :--- | :--- |
| Framework | **Hono 4**（`@hono/node-server`）——Node 26 直接執行 TS，沒有建置步驟 |
| Architecture | **Vertical Slice Architecture** |
| ORM | **Drizzle ORM + pg**（PostgreSQL）；`drizzle-kit` 建表與產生 migration |
| DB（測試環境） | **@testcontainers/postgresql**——`new PostgreSqlContainer('postgres:17')` |
| 主鍵 | **UUID v7**——`randomUUIDv7()`（`import { randomUUIDv7 } from 'node:crypto'`；全域的 `crypto` 是 Web Crypto，沒有這個函式） |
| 契約 | **`packages/contracts`**——`@hey-api/openapi-ts` 生成的 TS 型別（`@<proj>/contracts`）與 Zod schema（`@<proj>/contracts/zod`） |
| Request 驗證 | **`@hono/standard-validator`**——骨架包成 `validate()`，搭配契約的 Zod |
| 錯誤格式 | **RFC 9457 ProblemDetails**——骨架的 `problem.ts`；`type`／`title` 照 ASP.NET Core 的對照表，與 .NET core 逐碼一致 |
| CORS | **Hono 內建**（`hono/cors`） |
| Rate limit | **`hono-rate-limiter`**——全域粗上限，in-process |
| Linter | **ESLint**（共用 `packages/eslint-config`）+ **Biome** |
| Architecture Guard | **eslint-plugin-boundaries** |
| BDD Acceptance | **cucumber-js + Hono `app.request()`** |
| Formatter | **Biome** |
| Logging | **`console`** |

### 版本解析策略

template 用 placeholder，`/specforge:init` scaffold 時以 `npm view <pkg>@<major> version` 取該主版最新版填入，一律精確版號。
- 1.0 前的套件鎖在 minor 線（`@hono/standard-validator@0.4`、`hono-rate-limiter@0.5`、`drizzle-orm@0.45`、`drizzle-kit@0.31`）。
- `hono` 停在 4：`hono-rate-limiter` 支援 5 之前不升，要升兩者一起升。
- `drizzle-orm` 與 `drizzle-kit` 沒有宣告 peer 依賴：各取 minor 線最新版；不相容時 Verify 的 `drizzle-kit push` 會失敗。

共用工具鏈（TypeScript、ESLint、Biome、Zod 等）的版本走 frame 的 `PLACEHOLDERS.md`，與 web 同一組。

---

## 資料夾結構

```text
services/core/
├── src/
│   ├── features/
│   │   └── [Feature]/
│   │       └── [Action]/
│   │           └── route.ts              # export const route: RouteFactory——一個 action 一個檔（auto-discovery）
│   ├── domain/
│   │   └── errors.ts                     # AppError union（not_found／conflict／validation）＋建構函式
│   ├── infrastructure/
│   │   ├── db/
│   │   │   ├── client.ts                 # createDatabase(url)：pg Pool＋Drizzle；Database 型別
│   │   │   └── schema/
│   │   │       └── index.ts              # Drizzle 資料表定義（由 /build 新增，一表一 export）
│   │   ├── http/
│   │   │   ├── problem.ts                # problemResponse／appErrorResponse：ProblemDetails（型別取自 contracts）
│   │   │   ├── security-headers.ts       # security.md §3 標頭＋CSP；HSTS
│   │   │   ├── rate-limit.ts             # 全域粗上限＋429 ProblemDetails＋Retry-After
│   │   │   └── validate.ts               # validate(target, schema)：讀 request 輸入的唯一方式
│   │   └── routing/
│   │       ├── types.ts                  # AppDeps、RouteFactory
│   │       └── register-routes.ts        # 掃描 features/*/*/route.ts 並掛載
│   ├── app.ts                            # createApp(deps)：Tier 1 管線＋/health＋auto-discovery（不手動掛路由）
│   ├── config.ts                         # loadConfig(env)：環境變數經 Zod 驗證
│   └── server.ts                         # 進入點：loadConfig → createDatabase → createApp → serve
├── tests/
│   ├── support/
│   │   ├── world.ts                      # AppWorld：app、db、response
│   │   ├── hooks.ts                      # BeforeAll：postgres:17＋建表；Before：清表＋新 app；AfterAll：關閉
│   │   └── database.ts                   # pushSchema（drizzle-kit push）、truncateAllTables
│   ├── smoke/                            # init 的 smoke：health.feature＋health.steps.ts
│   └── steps/                            # /build 的 step definitions
├── drizzle/                              # drizzle-kit generate 產出的 migration（有正式 migration 時才出現）
├── cucumber.json                         # default：truth features＋smoke；focus：只跑命令列給的路徑
├── drizzle.config.ts
├── eslint.config.mjs                     # 一行，轉出 eslint.rules.ts
├── eslint.rules.ts                       # 共用規則＋禁讀未驗證的輸入＋slice 不掛 middleware＋禁 raw SQL＋boundaries
├── biome.json
├── tsconfig.json
└── package.json
```

### Route Auto-Discovery（`route.ts`）

- 每個 action 一個檔 `src/features/<Feature>/<Action>/route.ts`，`export const route: RouteFactory`，即 `(deps: AppDeps) => Hono`：回傳只掛這個 action 的 Hono 子路由，完整路徑寫在子路由上（例：`new Hono().post('/items', …)`）。
- `createApp` 啟動時掃描 `src/features/`，只認恰好兩層深的 `route.ts`（更淺、更深的都不掛），依路徑排序後以 `app.route('/', …)` 掛上。**新增 feature 時只需加檔案，不需修改 `app.ts`**；平行實作的 slice 也不會搶改同一個檔。
- 掃到的 `route.ts` 沒有 export 名為 `route` 的函式時啟動失敗，訊息指出是哪個檔：``<Feature>/<Action>/route.ts: expected `export const route: RouteFactory` ``。
- 依賴（`config`、`db`）經 `deps` 傳入（typescript.md §9 的 factory 注入）；slice 不 import `server.ts`，也不自建連線。
- **子路由不呼叫 `.use()`／`.onError()`／`.notFound()`**：每個子路由都掛在 `/`，子路由註冊的 middleware 會套到之後掛上的每個 slice 與 404，錯誤處理也會繞過 app 的 ProblemDetails（lint 擋）。只給某條路由的 middleware 直接寫在該路由上：`.post('/items', mw, validate('json', …), handler)`。handler 內的 `c.notFound()` 照常可用（回 app 的 404）。

---

### 重要架構注意事項（地雷）

以下都已在骨架實作。寫法以 `services/core` 內的實際檔案為準；本文只記原則與地雷，不重抄程式碼。

- **Node 直接執行 TS**（typescript.md §14）：`node src/server.ts` 直接跑，沒有建置步驟。四條規則：
  1. 只用可抹除的語法（`erasableSyntaxOnly`：`enum`、`namespace`、parameter properties 在 typecheck 就失敗）；
  2. 相對 import 寫 `.ts` 副檔名；
  3. 只當型別用的 import 寫 `import type`；
  4. 不用 tsconfig `paths`，要別名用 `package.json` 的 `imports`。

  違反前三條的都由 typecheck 擋下，不會到執行期才爆。
- **開發執行**：`pnpm --filter core dev`（`node --watch`）。`.env` 由 Node 內建的 `--env-file-if-exists` 載入，不用 dotenv。
- **契約改了要重跑 generate**：`just generate`（或 `pnpm --filter "@<proj>/contracts" generate`）重新生成並編譯 `packages/contracts/dist`。core 讀的是 `dist`，不重跑就拿到舊的型別與 Zod。
- **Zod schema 從 `@<proj>/contracts/zod` 取，不另寫**（typescript.md §10）。命名：
  - components 的 schema：`z<Schema>`（例：`zItem`、`zProblemDetails`）；
  - operation 的請求：`z<OperationId>Body`／`z<OperationId>Path`／`z<OperationId>Query`（例：`zCreateItemBody`、`zGetItemPath`、`zGetItemQuery`）；
  - operation 的回應：`z<OperationId>Response`。

  型別（`Item`、`ProblemDetails`…）以 `import type` 從 `@<proj>/contracts` 取。
- **path／query 的非字串參數要轉型**：URL 上的值都是字串，但生成的 `z…Path`／`z…Query` 對 `integer`／`number`／`boolean` 產生的是 `z.number()`／`z.boolean()`，不轉型（`?verbose=true` 會被判 400）。在 slice 內以生成的 schema 為底，只覆寫這些欄位：`zGetItemQuery.extend({ verbose: z.stringbool().optional() })`，數字用 `z.coerce.number()`。字串參數（含 `uuid`）直接用生成的。
- **建表只在測試用**：BDD 的 `BeforeAll` 以 `drizzle-kit push --force` 依 `src/infrastructure/db/schema/` 直接建表（等同 .NET 的 `EnsureCreated`）。正式環境的 migration 用 `drizzle-kit generate` 產生 SQL 檔（`drizzle/`）＋ `migrate()` 套用，不在 BDD 迴圈內。
- **每個 scenario 一個新 app**：`Before` 先清空 public schema 的所有資料表（通用查詢，`/build` 加表不必補 TRUNCATE），再用 `createApp` 建新 app，以 `app.request()` 在程式內打 API（等同 .NET 的 WebApplicationFactory）。限流計數因此不跨 scenario 累積。
- **World**：step 透過 `this.app` 發請求、`this.db`（Drizzle）驗 DB 權威狀態、`this.response` 取最後一個回應。欄位型別含 `undefined`，先用 `assert.ok(…)`（`node:assert/strict`）確認再用。step 與 hook 寫成 `function (this: AppWorld) { … }`（typescript.md §4 的例外）；step 檔放 `tests/steps/`。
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

- 每個 Slice（`src/features/<Feature>/`）只能引用 `src/domain/`、`src/infrastructure/`、`@<proj>/contracts`（生成物，唯讀）與 `@<proj>/shared`，**嚴禁跨 Slice 直接引用**。
- `eslint-plugin-boundaries`（`eslint.rules.ts`）隨 `pnpm --filter core lint` 驗證三條規則（對應 .NET 的 ArchUnitNET）：
  1. feature 切片互不引用（以切片名比對）；
  2. `src/domain` 不依賴 `src/infrastructure`；
  3. 產品碼（features、domain、infrastructure 與 `src/` 根下的 `app.ts` 等）不依賴 `tests/`。

---

## 資安守護

> 跨 boundary 共用規範見 [security.md](./security.md)；以下為 hono-api 特有實作。

### scaffold template 已內建

| 守護項 | 實作位置 | 說明 |
|:---|:---|:---|
| **安全標頭** | `infrastructure/http/security-headers.ts`（`app.ts` 的第一個 middleware） | security.md §3 全套＋CSP `default-src 'none'; frame-ancestors 'none'`；在 `await next()` 之後寫入，所以 `onError`／`notFound` 產生的錯誤回應也帶齊 |
| **HSTS** | 同上 | `max-age=31536000; includeSubDomains`。只在 `NODE_ENV=production`、且只對 HTTPS 請求（排除 localhost）送出，同 ASP.NET Core 的 `UseHsts`。TLS 在 proxy 終結時請求以 http 到達、不會送出（部署議題，骨架刻意不處理） |
| **錯誤回應格式** | `infrastructure/http/problem.ts`＋`app.ts` 的 `onError`／`notFound` | 所有 4xx/5xx 都是 `application/problem+json`；`type`／`title` 照 ASP.NET Core 的 ProblemDetails 對照表（27 個狀態碼，與 .NET core 逐碼一致），表外的碼兩邊都是 `type: about:blank`（`title` 少數不同，見〈與 .NET core 的已知差異〉）；未預期的錯誤回 500 時，丟掉 route 在丟出例外前設的標頭（`Set-Cookie`、快取、`ETag` 等）、保留 CORS，並加 `Cache-Control: no-cache,no-store`、`Pragma: no-cache`、`Expires: -1`（同 ASP.NET Core 的 exception handler）；body 的型別取自 `@<proj>/contracts` 的 `ProblemDetails` |
| **輸入驗證** | `infrastructure/http/validate.ts` | `validate(target, schema)` 包 `@hono/standard-validator`：失敗回 400，`errors` 以欄位完整路徑為 key（`name`、`address.street`、`items[0].name`，同 .NET）；JSON body 以其他 media type 送來回 415；JSON 壞掉回 400；沒有 body（或 body 為空）時以 `undefined` 驗證：選填的 body 照常進 handler，缺必填 body 回 400（同 .NET 的 binding） |
| **禁讀未驗證的輸入** | `eslint.rules.ts` | `src/features/**` 禁止 `c.req.json()`／`text()`／`parseBody()`／`formData()`／`arrayBuffer()`／`blob()`／`param()`／`query()`／`queries()`（含 `c.req.raw.*` 與解構出的 `req.*`）：只能讀 `c.req.valid(...)`，漏掛 `validate()` 就 lint 失敗 |
| **Body Size 限制** | `app.ts` 的 `bodyLimit` | 預設 1MB（`BODY_LIMIT_BYTES` 可調）；超過回 413，並帶 `Connection: close`（同 .NET：不讀完超大上傳，該連線不再重用） |
| **Rate limit** | `infrastructure/http/rate-limit.ts` | proxy-safe 全域粗上限（固定 key、不讀 IP），預設每分鐘 100（`RATE_LIMIT_PER_MINUTE` 可調）；`/health` 與 CORS preflight 不計；超過回 429 ProblemDetails＋`Retry-After`（至少 1 秒）。per-IP 分流與多實例的共享 store 屬 Tier 2（security.md §0）；要改 per-IP 時，取得真實 client IP 的做法寫在 `rate-limit.ts` 的註解（同 .NET `Program.cs` 的那段） |
| **CORS 收窄** | `app.ts` 的 `cors` | origin 白名單（`CORS_ORIGIN`，含 `*` 時 `loadConfig` 拒絕啟動）、headers `Content-Type`、methods GET/POST/PUT/DELETE/PATCH、maxAge 86400（security.md §4）；錯誤回應也帶 CORS header |
| **監聽位址** | `config.ts`＋`server.ts` | 預設只聽 `127.0.0.1`（同 Kestrel 預設只聽 localhost；用 `localhost` 連也通，Android 模擬器的 `10.0.2.2` 對應的正是主機的 `127.0.0.1`。不寫成 `localhost`：Node 可能只綁 `::1`，`127.0.0.1` 就連不到）；`HOST` 可改：容器部署、或讓區網上的實體手機連 dev server 時設 `HOST=0.0.0.0`（.NET 對應設 `ASPNETCORE_URLS`） |
| **設定與密鑰** | `config.ts` 的 `loadConfig` | 環境變數經 Zod 驗證，不合法就拒絕啟動並說明原因；production 缺 `DATABASE_URL` 即失敗（security.md §1） |
| **禁 Raw SQL** | `eslint.rules.ts` | `src/**` 禁止 `sql.raw`，以及把字串直接傳給 `execute()`（``db.execute(`…`)`` 會當 raw SQL 執行；只有 `` sql`…` `` 樣板會參數化）（G-7）。lint 只抓寫在呼叫裡的字串，先存進變數的字串靠 review。測試 hooks 豁免（骨架的清表用 `sql.identifier`，本身不需豁免） |

### `/build` 產出時必須遵守

- 每個 action 一個 `src/features/<Feature>/<Action>/route.ts`（auto-discovery，**禁止修改 `app.ts` 掛載路由**）。
- 所有 request 輸入（body、path、query）都經 `validate()`，只讀 `c.req.valid(...)`；schema 取自 `@<proj>/contracts/zod`（非字串的 path／query 參數照上方地雷轉型）。
- 可預期的失敗是值，不是例外：service 回 `Result<T, AppError>`（`@<proj>/shared/result`＋`src/domain/errors.ts`），路由以 `appErrorResponse(c, error)` 轉成 ProblemDetails；只有未預期的錯誤才 throw（由 `onError` 回 500）。
- 子路由不呼叫 `.use()`／`.onError()`／`.notFound()`；只給某條路由的 middleware 寫在該路由上（見〈Route Auto-Discovery〉）。
- 不用 `sql.raw`（G-7）；查詢走 Drizzle 的 query builder 或 `sql` 樣板（值自動參數化）。`db.execute()` 只接 `` sql`…` `` 樣板，不接字串。
- 設定只經 `loadConfig` 取得：新設定加進 `config.ts` 的 schema，不在其他地方直接讀 `process.env`。
- log 不帶密鑰、token 與連線字串（G-5）。
- 若設定 `Set-Cookie`，必須符合 security.md §2 Cookie 規範。

## 與 .NET core 的已知差異

兩 core 的 Tier 1 回應（安全標頭、CORS、限流、body 上限、錯誤回應的 `type`／`title`／`status`）以真實 server 逐筆比對一致。下表是兩個框架預設行為不同、骨架刻意不對齊的地方（2026-12-12 實測），都不涉及安全姿態。**驗收 scenario 與步驟定義不依賴這些行為**，換 core 重生後才不會失敗。

| 情境 | .NET core | Hono core |
|:---|:---|:---|
| 路徑存在、方法不符（如 `DELETE /health`） | 405＋`Allow` | 404 |
| 對 GET 路由發 `HEAD` | 405 | 200（無 body） |
| 不帶 `Origin` 的 `OPTIONS` | 405（路徑存在）／404 | 204＋CORS 方法與標頭 |
| 不在白名單的 origin 發 preflight | 204、無 CORS 標頭 | 204、有方法與標頭；兩邊都沒有 `Access-Control-Allow-Origin`，瀏覽器同樣擋下 |
| 帶 `Origin` 的一般回應的 `Vary` | 無（白名單只有一個 origin 時） | `Vary: Origin` |
| 路徑大小寫不同、結尾多 `/`（`/HEALTH`、`/health/`） | 視為同一路由 | 404 |
| 對不存在的路由送超過上限的 body | 404（不讀 body） | 413（先看 `Content-Length`） |
| JSON 欄位型別錯、或 body 為 `null` | 400 `Bad Request`，無 `errors`（反序列化即失敗） | 400 `One or more validation errors occurred.`＋`errors` |
| 驗證錯誤的訊息文字 | 如 `The Name field is required.` | 如 `Invalid input: expected string, received undefined` |
| ProblemDetails 的擴充欄位 | 多帶 `traceId` | 無 |
| JSON 成功回應的 `Content-Type` | `application/json; charset=utf-8` | `application/json` |
| 對照表外的狀態碼的 `title` | .NET 的 reason phrase；未命名的碼不給 `title` | Node 的 reason phrase；未命名的碼為 `Error`（418 大小寫不同，419、499 只有 .NET 有名稱） |

斷言欄位錯誤時，輸入用「缺必填欄位」（兩 core 都回 `errors`，key 相同），不用「型別錯」或 `null`；只斷言 `errors` 的 key（欄位名），不斷言訊息文字；斷言 `Content-Type` 時只比對 media type。

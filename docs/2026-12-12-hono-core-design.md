# Hono core brick 設計（SpecForge）

- 日期：2026-12-12
- 狀態：**已核准（2026-12-12）**
- 來源：superpowers:brainstorming（2026-12-12）。
- 依據的定案：`docs/重構計畫.md` §2／§3／§6／§7／§8；`docs/2026-12-08-multi-stack-design.md`（決定 A–H、reviewer 定案 1–8）；`docs/2026-12-08-phase2-stack-registry-design.md`（v1 範圍與 builder-check #1–#3：「真正抽框與片段組裝待某端有 >1 stack（Hono brick）才做」）；`tech-specs/security.md` §0（兩 core 安全等價）；`tech-specs/typescript.md`。
- 使用者決定：
  - 2026-12-11「1再來2」：先做 `packages/contracts`，再做 Hono → Expo，不等第 2 次試跑（原本只記在 CLAUDE.md；本塊補進 docs，見 G）。
  - 2026-12-12：開做 Hono；本機開 Docker，閘門在本機走完；採**方案 1**（各 stack 自帶、init 只組合）；契約生成**集中在 `packages/contracts`**，並補「不能跳過驗證」的護欄（修正初稿偏離計畫之處）；**開發與測試期由 Node 直接執行 TS，tsconfig 必開 `erasableSyntaxOnly`**，禁用 Node 原生不支援的 TS 語法，避免執行期才爆；init 問 core 用哪個時**不推薦**任何一個。

## 意圖與為什麼

讓 `core` 端在 init 時可選 **.NET Minimal API** 或 **Hono（Node 26／TypeScript）**。規格層（features、DSL、OpenAPI 契約、DBML）與技術無關，同一份規格由任一 core 實作；選 Hono 的專案是全 TypeScript 的 pnpm monorepo，不需要 .NET SDK，`packages/*` 連 core 都能共用（決定 E）。

這也是 registry 第一次「真的有得選」。registry 設計刻意把「init 與外殼依所選 stack 組合」延到這一塊；本塊把它做完，之後加 Expo（下一塊）只需新增 `stacks/mobile/expo/`，不必再改 init。

**完成的樣子**：init 問 core 用哪個 → 選 Hono → 一路裝好、smoke 綠（≥1 scenario、真的 PostgreSQL）；選 .NET 的產出與現在等價。

## 目標

1. registry 新增 `stacks/core/hono/`（profile＋骨架），通過 `stack-onboard` 閘門（smoke 綠＋使用者審）後才 commit、才出現在 init 選單。
2. Hono core 與 .NET core **安全等價**（security.md §0 Tier 1 全套）且**行為等價**（同一份契約、同樣的 ProblemDetails、同一條 smoke）。
3. init 與外殼改為**依所選 stack 組合**：stack 專屬的安裝指令、驗證指令、測試指令、techstack 列全由 profile 提供，init 不再寫死任何 stack。
4. `.NET + Next.js` 的 init 產出與現況**等價**（佈局同、smoke 綠、techstack 語意同）。
5. 新增 `tech-specs/hono-api.md`，`/build`（bdd、implement）讀得到 Hono 的慣例。

## 非目標 / 反目標

**非目標**
- 不加 mobile、不插 BFF、不支援「沒有 web 的專案」（web 維持必選，registry 設計 builder-check #7）。
- 不在兩個 core 之間遷移程式碼（換 core＝從契約＋Gherkin/DSL 重生，《重構計畫》§2）。
- 不支援 Node 以外的執行環境（edge、Workers、Bun、Deno）；母設計寫的是「Node Hono」。
- 不用 Hono RPC client（`hc`）；消費端一律用 `@<proj>/contracts`（決定 C）。
- 不在骨架放部署產物（Dockerfile）、日誌函式庫、執行期的 API 文件端點；正式環境的執行方式另議（見 D1）。
- 不做 .NET 兩專案拆分（§7 已定、另案）。

**反目標（就算能跑也算失敗）**
- 假綠：0 個 scenario 報成功，或 smoke 根本沒碰到 DB。
- 第二份真相：由程式碼產生 OpenAPI（如 `@hono/zod-openapi`）、手寫過線形狀、在 `packages/contracts` 以外再生一份 TS 契約碼。
- 兩 core 安全姿態不同（header、CORS、限流、錯誤形狀任一項不一致）。
- 執行期才爆的 TS 語法（enum、namespace、parameter properties、缺副檔名的 import…）。
- 為了跑 TS 加 tsx／ts-node、為了讀 `.env` 加 dotenv（Node 26 都內建）。
- 加新 stack 還得改 init。

## 約束

- 繼承：Claude-only；內部 skill `user-invocable:false`；smoke 硬門檻 scenario≥1；檔名／目錄 ASCII；版本 init 時解析、精確版號＋lockfile；腳本一律 TS（§7）；新依賴必須讓專案少維護東西（§3 原則 1）；不寫自訂 ESLint 規則（§6；設定內建規則可以）。
- 閘門（`skills/stack-onboard/SKILL.md`）：profile＋skeleton → registry 結構驗證 → smoke scenario≥1 → **停下交使用者審** → 核可後才 commit `stacks/core/hono/`。
- 本機 Docker Desktop 可開（2026-12-12 使用者確認）：Hono smoke 與 .NET `dotnet test` 都在本機實跑。

## 方案（考慮過的）

差別在「init 怎麼知道選了某個 stack 要做什麼」。

1. **（選定）每個 stack 自帶自己的東西，init 只負責組合。** profile 宣告安裝指令、驗證指令、測試指令、techstack 各分類的列；外殼只留 stack 無關的部分。之後加 stack 只要新增資料夾——正是 registry 設計延到這塊的事。代價：改動面最大，且要重驗 .NET＋web 等價。
2. **在 init／外殼加「選 Hono 就改做…」分支。** 這次最快，但每加一個 stack 就要回頭改 init（下一塊 Expo 立刻再改），違背 registry「加資料夾就好」。
3. **只做 Hono 骨架、先不接 init。** 不考慮：init 選不到 Hono，達不到完成標準。

使用者 2026-12-12 選 **方案 1**。

## 設計

以下除標「使用者定」或引用定案者外，皆為設計者的技術 call（CLAUDE.md：技術問題 AI 決定）；彙整見文末〈我的決定〉。

### A. profile 擴充（registry schema）

profile.md 維持「frontmatter＋固定章節」。init 是 Claude 照 `SKILL.md` 執行的步驟，不是腳本：profile 章節是 Claude 讀來照做的資料；`check-registry` 只做結構檢查（鍵與章節在不在），不解析章節內容。`## Install`／`## Verify` 的寫法：指令放 code block，Verify 另寫一行通過條件。

**frontmatter 新增兩個必填鍵**（`scripts/check-registry.ts` 的 REQUIRED 一起擴充，測試先寫）：
- `summary`：一行，說明這個 stack 適合什麼情況；init 讓使用者選 stack 時顯示。
- `test_command`：跑該端整套 BDD 的指令（justfile 的 `test-<端>` 用）。

**內文新增必備章節**（check-registry 加「章節存在」檢查）：
- `## Install`：init Step 5 在 `pnpm install` 與契約生成之後，依序執行的指令（沒有就寫「無」與理由）。
- `## Verify`：init Step 6 的完成標準：指令＋通過條件（含 scenario≥1）。
- `## techstack 片段`：改成依 techstack 分類分段——`### 三個基礎問題`（BDD、端、驗收 feature 歸屬各一行）；**該端自己的分類整段**（`### 前端（apps/web）`、`### 後端（services/core）`，之後 Expo 的 `### 行動端（apps/mobile）`，標題與整張表都由 profile 提供）；以及要併進**共用分類**的列（`### 資料`、`### 測試與驗證`、`### 共用與工具鏈`，每段放這個 stack 要加進該表格的列 `| 類別 | 採用技術 | 用途 |`，沒有就不寫）。這樣新增一端（如 mobile）時，外殼的 techstack 範本不必改。

既有章節（Run（聚焦）、DB／容器、DSL→step、Smoke、Feature 接線與地雷、版本 placeholder）保留。**既有兩個 profile（`core/dotnet`、`web/nextjs`）一併遷移到新 schema**（補 `summary`、`test_command`、`## Install`、`## Verify`，並把 techstack 片段改成分段式），內容取自現行 init Step 5／6 與 `techstack.template.md`。

### B. 外殼（frame）

- **`pnpm-workspace.yaml`**：`packages` 一律加 `services/*`。決定 G 原寫「core=Hono 時多收」；改成一律加，因為 pnpm 會忽略沒有 `package.json` 的目錄（2026-12-12 本機實測），core=.NET 時沒有影響，還少一個條件。`allowBuilds` 若要加只有 Hono 才裝的套件：未安裝時無作用；每列註明哪個 stack 需要；預設 `false`，功能必需才 `true`（以實際 `pnpm install` 的 ERR_PNPM_IGNORED_BUILDS 清單為準）。
- **新增 `frame/PLACEHOLDERS.md`**：外殼套件與共用 TS 工具鏈的版本（TypeScript、typescript-eslint、ESLint、eslint-plugin-boundaries、eslint-import-resolver-typescript、Biome、`@types/node`、Zod、`@hey-api/openapi-ts`）。各 stack 的 PLACEHOLDERS.md 只留自己專屬的。理由：web 與 Hono 共用這些版本，一份來源才不會漂；也解掉「外殼套件的版本只靠 web 的清單解析」這個上一塊留下的待辦。init 用完即刪。
- **`PREREQUISITES.md`**：維持一份「工具目錄」（Node、pnpm、.NET SDK、Docker、Git，選用 just）；init 依所選 stack 的 `prereqs` 聯集刪掉用不到的工具列與對應驗證指令（Git、just 一律保留）。工具跨 stack 共用，放外殼一份；init Step 1 本來就逐工具寫檢查方式，兩處對得上。
- **`justfile`**：測試段改由 init 依各端 profile 的 `test_command` 產生——每端一個 `test-<端>`，`test-all` 依序跑所有端。（現在的 `test-all` 只跑 pnpm 套件、漏掉 .NET core，一併修正。）其他 recipe（`dev`、`build`、`lint`）是 `pnpm -r`／`--filter` 的通用寫法，不綁 stack，本塊不動：選 Hono 時自然涵蓋 core；選 .NET 時它們不含 core，這是既有缺口、不在本塊範圍。
- **`.gitignore`**：保留各 stack 的條目（`.NET` 的 `bin/`、`obj/` 等），不依所選 stack 過濾；多出來的條目無害。
- **`techstack.template.md`**：改成外殼骨架：標題、三個基礎問題表、**一個放各端專屬分類的位置**（init 依端的順序貼上各 profile 的整段分類，例如前端、後端）、**共用分類**（資料、測試與驗證、共用與工具鏈）與其跨 stack 固定列（PostgreSQL 17、UUID v7 原則、pnpm workspace、`packages/shared`、TypeScript、`packages/contracts`）、範圍外。init 再把各 profile 要併進共用分類的列插進去；沒有列的分類整段刪（technical-research 的 techstack 規則）。外殼不列舉端專屬分類，所以之後加 mobile 不必改範本。「已設計，之後引入」裡的「核心換實作」改成：core 於 init 時二選一，之後換 core 從契約＋Gherkin/DSL 重生。
- **`packages/tsconfig/base.json`**：加 `erasableSyntaxOnly: true`（使用者定，見 D1）。放在 base 是因為 Node 直接執行的 TS 不只 core：`packages/shared`（core 在執行期 import 它的 `.ts`）、`packages/eslint-config/index.ts`、`eslint.rules.ts` 也是。`packages/contracts` 的 `tsconfig.build.json` 只在生成碼需要時才覆寫為 `false`（它由 tsc 編譯、從不被 Node 直接執行）。
- **`packages/contracts`**（見 D4）：加 Zod 產生器；輸出改成 Node 能直接執行的 import 寫法；`zod` 列為 dependency。

### C. init（`skills/init/SKILL.md`）

步驟編號不變（外部文件引用 Step 3.5、Step 6）。
- **Step 1 工具鏈檢查**：現行文字已規定「先做 Step 2.5 的選擇再回來檢查」，範圍是所選 stack 的 `prereqs` 聯集，所以選 Hono 不會被要求裝 .NET SDK；不必改。
- **Step 2.5 選 stack**：某端有多個 stack 時用選擇題問，每個選項顯示 `title` 與 `summary`，**不標推薦**（使用者 2026-12-12 定：專案要用哪個 core 不推薦）。這是 CLAUDE.md「選擇題附推薦」偏好的刻意例外，寫進 SKILL.md 時註明，免得之後被當成疏漏補上推薦。目前只有 core 有多個 stack；之後其他端也有多個時，推薦與否再問使用者。
- **Step 2 衍生值**：只列出所選 stack 實際會用到的（例：選 Hono 不列 C# namespace）。
- **Step 3 複製與 placeholder**：多讀 `frame/PLACEHOLDERS.md`；複製時排除建置產物（`node_modules/`、`bin/`、`obj/`、`dist/`、生成目錄）；PREREQUISITES 依 `prereqs` 聯集過濾；justfile 寫入測試 recipe。殘留 placeholder 檢查不變。
- **Step 4 techstack**：照 B 組合；之後的一致性檢查不變（BDD techstack＝各 profile `bdd_runner`、端＝所選端）。
- **Step 5 安裝**：`pnpm install` → 契約生成（外殼）→ 各所選 profile 的 `## Install`。
- **Step 6 完成標準**：各所選 profile 的 `## Verify` 全部通過。web 的 Verify 補上 lint 與 typecheck（《重構計畫》§8 早就規定 web 要過這兩項，但 init 一直只跑 BDD；上一塊留下的待辦）。
- 檔頭 description 與「v1：…」的說明文字更新。

### D. Hono 骨架（`stacks/core/hono/`）

**profile**：`end: core`、`id: hono`、`title: "Hono on Node 26 (cucumber-js)"`、`slot: services/core`、`bdd_runner: cucumber-js`（§7）、`prereqs: [docker, node>=26, pnpm]`、`test_command: pnpm --filter core test:bdd`。套件名固定為 `core`（比照 `web`）。

**D1 執行方式與語法護欄（使用者定）**
- 開發與測試期由 **Node 26 直接執行 TS**（原生 type stripping），不建置、不加 tsx。
- tsconfig **必開 `erasableSyntaxOnly`**：Node 不支援的語法（enum、有執行期效果的 namespace、parameter properties、`import =`／`export =`）在 typecheck 就擋下，而不是執行期才爆。base 已開（見 B），core 的 tsconfig 仍**明寫一次**並加註原因，讓意圖看得見、不怕 base 被改。
- 同類「執行期才爆」的另外兩種，也由 typecheck 擋：
  - `module`／`moduleResolution: NodeNext`＋`allowImportingTsExtensions`＋`noEmit`：相對 import 一律寫 `.ts` 副檔名，漏寫就 typecheck 失敗。
  - `verbatimModuleSyntax`（base 已開）：只當型別用的 import 必須寫 `import type`，否則 Node 抹掉型別後會找不到 export。
- 不用 tsconfig `paths` 別名（Node 不認得）；需要別名時用 package.json 的 `imports`。
- 驗證時用負向探針證明護欄是活的（見〈驗證〉第 4 點）。
- 正式環境怎麼跑（直接跑 TS 或先編譯）不在這塊決定；骨架的 `start` 暫時也直接跑 TS（見〈我的決定〉）。

**D2 Tier 1 管線（順序對齊 .NET 的 `Program.cs`）**

`createApp(deps)` factory 組出 Hono app（依賴注入照 typescript.md §9），`src/server.ts` 讀設定、建依賴、用 `@hono/node-server` 起服務。
1. 錯誤處理：`app.onError`（未預期例外 → 500 通用 ProblemDetails，記 log 但不回 stack，G-6）、`app.notFound`（404 ProblemDetails）。
2. 安全標頭：`hono/secure-headers`，**輸出的 header 集合與 security.md §3 完全一致**：覆寫與 §3 不同的 Hono 預設值（例如 X-Frame-Options、Referrer-Policy），關掉 §3 以外的預設 header（也符合 Tier 3「不做 COOP/CORP/COEP」）；CSP `default-src 'none'; frame-ancestors 'none'`；HSTS 只在 production、值照 §3。
3. CORS：`hono/cors`，origin＝`CORS_ORIGIN` 白名單（嚴禁 `*`）、headers `Content-Type`、methods GET/POST/PUT/DELETE/PATCH、maxAge 86400（§4）。
4. body 上限：`hono/body-limit`，預設 1MB（環境變數可調），超過回 413 ProblemDetails。
5. 限流：`hono-rate-limiter`，**proxy-safe 全域粗上限**（固定 key、不讀 IP）、預設每分鐘 100（可調）、`/health` 豁免、超過回 429 ProblemDetails＋`Retry-After`（至少 1 秒）；per-IP 留註解當 opt-in，前提同 .NET 的註解（先讓真實 client IP 可信）。
6. `/health` → `{ status: "ok" }`。
7. 自動註冊的功能路由（D8）。

**D3 錯誤模型與 ProblemDetails**
- 依 typescript.md「錯誤即型別」：領域錯誤是 `kind` 鑑別的 union（not_found、conflict、validation…），service 回 `Result`；路由邊界把錯誤轉成 ProblemDetails，狀態對應同 .NET 的 `AppExceptionHandler`（404／409／400＋errors，其餘 500）。
- 回應 `Content-Type: application/problem+json`，一律帶契約要求的 `type`／`title`／`status`；`title` 用 reason phrase，`type` 對齊 .NET 的輸出。ProblemDetails 的型別取自 `@<proj>/contracts`，契約一改形狀不符就 typecheck 紅。
- 實作時兩 core 逐狀態碼對照輸出（400／404／409／413／429／500）；任一方缺契約必填欄位（例如某狀態沒有 `type`），就修那一方，兩邊一致為止。

**D4 契約碼與輸入驗證（使用者定：生成集中在 `packages/contracts`）**
- 依 typescript.md §10、《重構計畫》§7、決定 E：TS 端的契約碼只在 `packages/contracts` 生成。contracts 的 openapi-ts 加上 `zod` 產生器（請求的 body／path／query schema），與既有的型別＋client 一起編進 `dist/`；Hono core 以 workspace 依賴 `@<proj>/contracts` 使用型別與 Zod（建議走子路徑 export，讓 server 不必載入 client 程式）。web 不受影響，Route Handler 需要時也可直接用同一份 Zod。
- contracts 輸出改成 Node 能直接執行：生成碼的相對 import 帶 `.js` 副檔名（openapi-ts 的 module extension 設定，或讓它依 NodeNext 推出），編出來的 `dist` 才能被 Node 直接 import；Next 打包照常。
- core 吃的是編好的 `dist`（`skipLibCheck` 跳過生成的 `.d.ts`），不會踩到上一塊「生成碼不符嚴格 tsconfig」的問題。
- 驗證管線（security.md §5）：骨架提供 `validate(target, schema)`（包 `@hono/standard-validator`），失敗回 400 ProblemDetails，`errors` 形狀同契約（欄位 → 訊息陣列），`title` 對齊 .NET。
- **不能跳過驗證的護欄**：.NET 會自動驗，Hono 要每條路由自己掛，漏掛就不驗。補法：用 ESLint 內建規則（`no-restricted-syntax` 一類的設定，不是自訂規則）禁止 `src/features/**` 直接讀原始 body（`c.req.json()`、`text()`、`parseBody()`、`formData()`、`arrayBuffer()`、`blob()` 等），只能讀 `c.req.valid(...)`——跟 web 禁原生 fetch 同一招。
- 契約改了要重跑 `pnpm --filter "@<proj>/contracts" generate`（或 `just generate`），與 web 相同；寫進 tech-spec。

**D5 資料層**
- Drizzle ORM＋`pg`；schema 寫在 TS（`src/infrastructure/db/schema/`）。
- UUID v7 用 Node 26 內建的 `randomUUIDv7()`（`import { randomUUIDv7 } from 'node:crypto'`），應用層產生、DB 不設 default（§7「原生產生」，對齊 .NET 的 `Guid.CreateVersion7()`）。（2026-12-12 實作時更正：原文寫 `crypto.randomUUIDv7()`，但全域 `crypto` 是 Web Crypto、沒有這個函式；當初的本機確認是在 `node -e` 下跑的，那裡的 `crypto` 剛好是 `node:crypto` 模組。）
- 測試：每次測試對全新的 container 依 TS schema 直接建表（等同 .NET 的 `EnsureCreated`，空 DB 不會有 rename 的互動提問）；實作時以 spike 決定用 drizzle-kit 的程式化 push 或 CLI `drizzle-kit push --force`，並處理「schema 還沒有任何表」的情況。
- 正式環境 migration 用 `drizzle-kit generate`＋`migrate()`，不在 BDD 迴圈內（同 .NET）。
- 產品碼禁 `sql.raw`（G-7 的 Hono 版，ESLint 內建規則擋；測試 hook 豁免）。

**D6 BDD 骨架（cucumber-js，§7）**
- 設定檔 `cucumber.json`（資料檔，不是腳本；§7「必須確實載入設定檔」）：default profile 的 paths＝`../../specs/truth/features/core/**/*.feature`＋`tests/smoke/**/*.feature`；另設**不含 paths 的 `focus` profile**（§7 聚焦執行）；`import` 直接載 `tests/**/*.ts`（Node 直接執行）；未定義或 pending 的 step 視為失敗。
- hooks：`BeforeAll` 啟 `@testcontainers/postgresql`（`postgres:17`，同 .NET）並建表（timeout 放寬）；`Before` 清空 public schema 的所有資料表（通用查詢，`/build` 不必每加一張表就補一行；還沒有任何表時什麼都不做、不報錯；也讓 smoke 確實碰到 DB）；`AfterAll` 關連線、停 container。
- step definitions 放 `tests/steps/`：bdd skill 的規則是「沿用專案現有的目錄結構」，所以骨架的目錄就是慣例，`/build` 會照著放；tech-spec 寫明。
- 每個 scenario 建一個新 app（`createApp` 很便宜），以 Hono 的 `app.request()` 在程式內打 API（等同 WebApplicationFactory），限流計數也不會跨 scenario 累積。
- smoke：`tests/smoke/health.feature`，Gherkin 與 .NET 的 `Health.feature` 逐字相同。
- step definition 需要 cucumber 的 World（`this`）時用 function expression（typescript.md 例外清單補一條）。
- 聚焦執行（寫進 profile 與 tech-spec）：模組＝`--profile focus` 加該模組的 features 目錄、單一 feature＝檔案路徑、單一 scenario＝`--name`。

**D7 架構守門與 lint**
- 與 web 同一套：共用 `@<proj>/eslint-config`、Biome、eslint-plugin-boundaries（＋TS resolver）、TypeScript strict。版本沿用 §7 定給 web 的那組。
- boundaries 規則對應 .NET 的 3 條 ArchUnit：功能切片互不引用（以捕獲的切片名比對）、domain 不依賴 infrastructure、產品碼不依賴 tests。
- ESLint 設定照 §7 的形狀：`eslint.config.mjs` 只有一行 re-export `eslint.rules.ts`。

**D8 路由自動註冊**：每個 action 一個檔 `src/features/<Feature>/<Action>/route.ts`，export 一個「依賴 → Hono 子路由」的 factory；啟動時掃描、依路徑排序掛上（對齊 .NET 的 `IEndpointModule` 掃描；新增功能不改 `app.ts`，平行實作也不會搶改同一個檔）。掃到形狀不對的檔就啟動失敗，訊息講清楚是哪個檔。

**D9 設定與密鑰**：`src/config.ts` 用 Zod 解析環境變數（`DATABASE_URL`、`CORS_ORIGIN`、`PORT`、body 上限、限流上限、`NODE_ENV`）。dev 預設值明顯 dev-only（連線字串比照 .NET 的 appsettings；`PORT` 預設 5000，同 Kestrel 預設，web 指向 core 的設定不因換 core 而變）；production 缺 `DATABASE_URL` 啟動即 throw（security.md §1）。`.env` 用 Node 內建的 `--env-file-if-exists`，不加 dotenv。

**D10 版本**：Hono 專屬套件（hono、`@hono/node-server`、`@hono/standard-validator`、hono-rate-limiter、drizzle-orm、drizzle-kit、pg、`@types/pg`、`@cucumber/cucumber`、`@testcontainers/postgresql`）列在骨架的 PLACEHOLDERS.md，以 `npm view` 解析精確版號；共用工具鏈與 Zod 走 `frame/PLACEHOLDERS.md`。pre-1.0 套件不可浮動；drizzle-orm 與 drizzle-kit 版本要相容。

**D11 骨架目錄（實作可微調）**

```
services/core/
├── package.json        # name "core"；dev / start / lint / typecheck / test:bdd
├── tsconfig.json       # extends base；明寫 erasableSyntaxOnly；NodeNext＋allowImportingTsExtensions＋noEmit
├── eslint.config.mjs   # 一行 re-export eslint.rules.ts（§7）
├── eslint.rules.ts  biome.json  cucumber.json  drizzle.config.ts
├── PLACEHOLDERS.md     # init 用完即刪
├── src/
│   ├── server.ts       # 讀設定、建依賴、serve
│   ├── app.ts          # createApp(deps)：Tier 1 管線＋/health＋自動註冊
│   ├── config.ts
│   ├── domain/errors.ts
│   ├── infrastructure/{db,http,routing}/
│   └── features/       # 功能切片（init 時為空）
└── tests/
    ├── support/        # World、hooks（container、建表、清表）
    ├── smoke/          # health.feature＋steps
    └── steps/          # /build 產生的 step definitions
```

### E. tech-spec 與 skill 同步

- 新增 `tech-specs/hono-api.md`，結構比照 `dotnet-api.md`：技術棧、版本解析、資料夾結構、重要注意事項（地雷）、聚焦執行、切片隔離、資安守護（骨架已內建／`/build` 必須遵守）。依 §7 只寫骨架與慣例，不寫語法細節。
- `typescript.md`：適用範圍加 `services/core`（core=Hono）；新增「Node 直接執行的 TS 只能用可抹除語法」一節（D1 護欄）；例外清單加 cucumber step 的 function expression；ProblemDetails 描述去掉 .NET 專屬字眼。
- `security.md`：§3 的 boundary 表加 Hono 列；§5、§6 補 Hono 機制；G-7 擴及 Hono（`sql.raw`）；§0「Hono 須自備 RFC 9457」改為已實作。
- `nextjs-web.md`：contracts 的輸出（Zod、`.js` 副檔名）同步。
- `skills/_shared/tech-reference-reading-order.md`：清單加 `hono-api`，並寫明對應：依 `techstack.md` 的後端列，core=.NET 讀 `dotnet-api`＋`csharp`，core=Hono 讀 `hono-api`＋`typescript`（`/build` 的 bdd、implement 都經這份找 tech-spec）。
- `skills/stack-onboard/SKILL.md`：profile 章節清單更新為新 schema。
- `skills/init/SKILL.md`：見 C。

### F. 順手修（都直接關係到「兩 core 等價」或「照定案」）

1. **.NET 的 HSTS 對齊 §3**：.NET `UseHsts()` 預設 30 天、不含子網域；§3 要 `max-age=31536000; includeSubDomains`。在 `Program.cs` 用 `AddHsts` 設成 §3 的值，兩 core 才一致。
2. **web 的 ESLint 設定照 §7**：§7（2026-12-09 定）說 `eslint.config.mjs` 只留一行 re-export `eslint.rules.ts`，但 web 骨架從沒照做（git 歷史沒有 `eslint.rules.ts`）。Hono 照 §7 做，web 一起改成同樣形狀。
3. **init 驗 web 的 lint 與 typecheck**：見 C Step 6（§8）。

### G. docs 同步

- `docs/重構計畫.md`：§7 後端列註明 Node＝Hono；§7 工具鏈補「Node 直接執行的 TS 必開 `erasableSyntaxOnly`」（使用者 2026-12-12）；§8「Node 與 mobile 在第 2 次試跑後補」改記 Hono 提前（使用者 2026-12-11「1再來2」）；§10 brick 順序列改記此決定與現況。
- `docs/2026-12-08-multi-stack-design.md`〈下一步〉#4：更新狀態；決定 G 的 `services/*` 註明改為一律收。
- `docs/plans/2026-12-11-second-trial-run-runbook.md`：init 現在會問 core，試跑依 §9 範圍選 .NET；刪「Hono 要等這輪之後」的過時句。
- `README.md`：前置需求的 .NET SDK 註明「core 選 .NET 時才需要」。
- `CLAUDE.md`〈下一步〉：完成後更新。

## 驗證（閘門）

本機開 Docker。

1. **靜態**：`node --test scripts/check-registry.test.ts`（新 schema＋真實 registry）、`scripts/check-skills.test.ts`、`skills/gherkin-and-dsl/scripts/audit.test.ts` 全綠。
2. **.NET＋web 等價**（照 init SOP 實例化一份 throwaway）：**基準＝改動前以目前 `main`（`6a8a8a9`）的模板實例化的產出**，與改動後的產出逐檔比對：佈局同；techstack 語意同（容許排版差異）；PREREQUISITES 同；justfile 只差在測試 recipe（`test-all` 改為涵蓋 core）；`dotnet test services/core` → `Passed ≥1、Failed 0`（**第一次在本機跑 .NET 執行期**）；web lint 0、typecheck 0、BDD passed≥1；contracts 改輸出後，以非空契約＋真實 import 重驗 web 的消費路徑。
3. **Hono＋web**（throwaway）：`pnpm install`（沒有 ignored-builds 錯誤）→ 契約生成 → core lint 0、typecheck 0、`test:bdd` smoke passed≥1（真 PostgreSQL）→ web 三項全綠；PREREQUISITES 不含 .NET；techstack 組合正確；沒有殘留 placeholder。以非空契約驗 core 真的能 import contracts 的型別與 Zod 並用來驗請求。
4. **負向探針**（一次性，不放進骨架）：
   - 語法護欄：在 core 寫 enum、parameter property、缺副檔名的相對 import → `typecheck` 各自失敗。
   - Tier 1：未知路由 → 404 problem+json；超過 body 上限 → 413；超過限流 → 429＋`Retry-After`＋problem body，`/health` 不受影響；驗證失敗 → 400＋errors；header 集合與 .NET 相同（production 才有 HSTS）；白名單外的 origin 拿不到 `Access-Control-Allow-Origin`。
   - lint 護欄：跨切片 import、`sql.raw`、features 直接讀 body → 各自被擋。
5. **閘門停點**：把 Hono 骨架、profile 與上面的結果交給使用者審；**核可後才 commit `stacks/core/hono/`**。其餘改動（init、外殼、既有 profile 遷移、contracts、tech-spec）在第 2 點驗過後可先 commit。

## 風險與退路

| 風險 | 影響 | 先驗證／退路 |
|---|---|---|
| cucumber-js 以 `import` 載 `.ts` 時，Node 直接執行不如預期 | BDD 跑不起來 | 實作第一步 spike；不行才考慮加 loader——那是新依賴，先回報使用者 |
| `packages/shared` 的 `.ts` 經 pnpm symlink 後被當成 node_modules 內的檔案而不給執行 | core 執行期 import 失敗 | 已有先例：web 的 ESLint 經 Node 載入 `@<proj>/eslint-config` 的 `index.ts`（同樣走 symlink），2026-12-11 web lint 綠，所以風險低；spike 再確認 core 的執行期路徑。退路：core 不在執行期 import `packages/shared`，該處改由 core 自帶 |
| contracts 改成 `.js` 副檔名輸出後，web 的打包或型別出問題 | web 紅 | 驗證第 2 點重驗 web 的消費路徑 |
| contracts 的生成碼（client runtime）不符 `erasableSyntaxOnly` | contracts build 紅 | 只在 `tsconfig.build.json` 覆寫為 `false`（它不被 Node 直接執行） |
| drizzle 依 schema 建表在非互動環境仍提問，或 schema 為空時報錯 | 測試卡住或紅 | 空 DB＋`--force`；schema 沒有表時跳過建表 |
| Hono 或中介層的預設值與 §3、§4 不同 | 安全姿態漂移 | 一律顯式設定；負向探針逐項驗 |

## 留給實作者（plan 階段）

- 各套件的確切 API 與 major 版本（動工前用 Context7 查）。
- `validate()`、ProblemDetails helper、路由 factory 的確切簽名；World 的寫法；ESLint 禁讀 body 的確切規則寫法。
- justfile 測試 recipe 的語法；PREREQUISITES 過濾規則的確切文字。
- `allowBuilds` 的實際清單。
- profile `## Verify` 通過條件的確切比對字串（cucumber 的 `N scenarios (N passed)`）。
- contracts 的 Zod 子路徑 export 命名。

## 我的決定（請審）

計畫沒寫、由我決定的項目，都可以推翻：

1. ORM 用 **Drizzle**＋`pg`（輕、schema 寫在 TS、migration 由工具產生）。
2. 限流用 **hono-rate-limiter**、驗證中介層用 **@hono/standard-validator**。
3. 路由**自動註冊**（對齊 .NET）。
4. 測試**依 schema 直接建表**、每個 scenario **清空所有資料表**。
5. **`services/*` 一律收進 pnpm workspace**（決定 G 原寫「選 Hono 才加」）。
6. **`erasableSyntaxOnly` 放在共用 base**（不只 core），因為 `packages/shared` 等也被 Node 直接執行；core 的 tsconfig 另外明寫一次。
7. **正式環境怎麼跑，這塊不決定**：你核准的是「開發與測試期」直接跑 TS；骨架的 `start` 暫時也直接跑 TS，等部署議題再定。
8. 共用工具鏈版本搬到 **`frame/PLACEHOLDERS.md`**。
9. 順手修 F1（.NET HSTS）、F2（web ESLint 形狀）、F3（init 驗 web lint＋typecheck）。
10. justfile 只改測試 recipe；`.gitignore` 不依 stack 過濾。

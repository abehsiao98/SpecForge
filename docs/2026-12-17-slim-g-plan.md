# 精簡 G 實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL：用 superpowers:subagent-driven-development 或 superpowers:executing-plans 逐 task 執行；步驟用 `- [ ]` 追蹤。

**Goal：** 執行 `docs/2026-12-12-slim-and-real-design.md` §G（2026-12-17 精簡版）：把每個系統都會用到的固定做法寫進 stack 模板，用測試或 lint 把關。

**Architecture：** 分段做。每段：改 stack 模組 → `node scripts/real-run.ts` 兩個 core＋web 全綠 → 派 subagent 審查 → commit。⓪ 先做出 real-run，之後每段都用它驗。本文件寫全部路線與 ⓪ 的細部；其餘各段開工時才展開細部 task，因為各段要新增的套件得先給使用者確認，寫法也要等實機跑過才定得下來（設計文件 2026-12-17 進度）。

**Tech Stack：** Node 26 直跑 TypeScript（`node --test`）、Docker、just；stack 模組 `stacks/`。

**Spec：** `docs/2026-12-12-slim-and-real-design.md` §G（含 2026-12-17 進度的三個翻案、套件清單與規範瘦身）、§H（real-run 也是升級的驗證）；`docs/重構計畫.md` §3.6、§4.1、§7。

## Global Constraints

- 只依 `docs/` 的定案做；需求問題用選擇題問使用者（背景＋推薦），技術問題自己決定。
- 檔名 ASCII；script 一律 TS、Node 直跑。
- 版本一律寫精確版號；新增套件動手前先列給使用者確認。
- 模板註解只在「不寫會被改壞」的地方留一行原因。
- 規則搬進模板（lint、測試、骨架）後，同時從 stack 規範刪掉。
- 每段的閘門：靜態（`node --test "scripts/*.test.ts" "skills/gherkin-and-dsl/scripts/*.test.ts"`、`node scripts/check-skills.ts`、`node scripts/check-registry.ts`）＋ `node scripts/real-run.ts` 全綠 → subagent 審查 → commit 到本機 `main` → push（使用者 2026-12-18 決定：每段 commit 後直接 push）。

## 路線

| 段 | 內容（設計文件） | 要先給使用者確認的套件 |
| --- | --- | --- |
| ⓪ | `scripts/real-run.ts`（§G ⓪）；④ 的固定探測等 ④ 做好再加進來 | 無 |
| 1 | 規範瘦身＋lint 補強（2026-12-17 進度、§D）：先把該硬擋的升成 error，再砍 `typescript.md`、`csharp.md` 已被擋下的段落。排第一，後面各段的程式就照最終規則寫 | 無 |
| 2 | ① 錯誤、追蹤與維運 | 無（預期都用內建的） |
| 3 | ② 設定與時間；BannedApiAnalyzers 從這段開始用，§G 仍寫「架構測試擋」的條文一併對齊；也禁 `T:System.NotImplementedException`（第 1 段刪 SOLID 表時，這條沒有別處擋，暫時留在 `csharp.md`，禁了之後刪掉那行） | `Microsoft.Extensions.TimeProvider.Testing`、`Microsoft.CodeAnalysis.BannedApiAnalyzers` |
| 4 | ③ 資料存取（`version` 只給契約有 PUT 的表） | `EFCore.NamingConventions` |
| 5 | ④ 契約慣例（body 回歸自然語意）＋ real-run 的固定探測。探測檔要在 init 之後加進專案：先 commit 它，或在加之前就驗完 git，否則 git 檢查必紅 | 無 |
| 6 | 登入預留：core 只驗 JWT Bearer，測試用對稱 dev key 簽假 token；401／403 的固定出口。endpoint 若預設要驗章，第 5 段的探測要跟著帶 dev token | .NET 的 `Microsoft.AspNetCore.Authentication.JwtBearer` |
| 7 | ⑤ web | 表單套件（推薦 TanStack Form）；TanStack Query 已在 catalog |

表中的套件使用者 2026-12-18 已一次確認（表單用 TanStack Form）；實作時發現用不到的就不加，並回報。

順序的理由：①～⑤ 照設計文件的相依（③ 的時間欄位要 ② 的時鐘、③④ 的 409 要 ① 的錯誤格式、⑤ 要 ①②④ 與登入的出口）。

## Review Focus（⓪）

- Docker 沒在執行：一開始就停並說明，不要裝了幾分鐘才失敗。
- 某一步失敗：照樣 `docker compose down`，不把 5433／5100／3100 留給下一個 core 撞。
- 路徑長度：舊專案最長的檔案在專案內 212 字元，`%TEMP%\sfr\` 前綴 38 字元，Windows 上限 260，目錄名要 ≤ 4 字元。
- 第一個 core 失敗：第二個照跑，摘要兩個都列。
- 檢查留下沒進 `.gitignore` 的產物：`just check` 之後 git 不乾淨算失敗。init 是在檢查之後才 commit，所以內容固定的產物已經在第一個 commit 裡、git 照樣乾淨：再用 init 自己的 `assemble` 算出它寫了哪些檔案，和 `git ls-files` 比，多了（lockfile 除外）或少了（模板檔被誤擋）都算失敗。
- 失敗時看得到原因：主控台印出失敗那一步的最後 40 行，stdout 與 stderr 要照寫出的順序合在一起，不能把 stderr 全接在後面。

---

### ⓪ Task 1：`scripts/real-run.ts`

**Files:**
- Create: `scripts/real-run.ts`、`scripts/real-run.test.ts`
- Modify: `CLAUDE.md`（驗證）、`.claude/skills/upgrade-stacks/SKILL.md`（盤點第 1 步改用 real-run 建的專案）、`docs/adding-a-stack.md`（驗證第 2 步：core 用 `--core <id>`）、`docs/2026-12-12-slim-and-real-design.md`（進度：⓪ 完成、線一實機複驗結果）

**Interfaces:**
- Produces：`node scripts/real-run.ts [--core <id>]`，全綠 exit 0，否則 1。每個 core 一個專案 `<tmpdir>/sfr/<id 的首字母><n>`，每一步的指令與輸出寫在同層的 `<目錄名>.log`（init 的安裝與檢查細節在 init 自己的 log，路徑寫在裡面）；專案名稱 `Real Run <id>`（衍生代號 `real-run-<id>`，compose 專案也是這個名字）。④ 段之後會在 init 與 `just check` 之間插入固定探測。
- `export const nextName = (entries: readonly string[], prefix: string): string`
- `export const commitMismatch = (tracked: readonly string[], written: readonly string[]): { extra; missing }`（lockfile `pnpm-lock.yaml` 不算多）

- [x] **Step 1：寫失敗的測試**（`scripts/real-run.test.ts`）

```ts
test('nextName takes the next number after the highest one for its prefix', () => {
  assert.equal(nextName(['d19', 'd20', 'd20-run.log', 'd9c', 'D7', 'h15'], 'd'), 'd21')
  assert.equal(nextName(['h15'], 'd'), 'd1')
  assert.equal(nextName([], 'h'), 'h1')
})

test('commitMismatch lists committed files init did not write, and written files git does not hold', () => {
  assert.deepEqual(
    commitMismatch(['a.ts', 'pnpm-lock.yaml', 'tsconfig.tsbuildinfo'], ['a.ts', 'apps/web/.env.development']),
    { extra: ['tsconfig.tsbuildinfo'], missing: ['apps/web/.env.development'] },
  )
  assert.deepEqual(commitMismatch(['a.ts', 'pnpm-lock.yaml'], ['a.ts']), { extra: [], missing: [] })
})
```

- [x] **Step 2：跑 `node --test scripts/real-run.test.ts`，預期 FAIL（找不到模組）**
- [x] **Step 3：實作 `scripts/real-run.ts`**
  - `nextName`：只算整個名稱是「prefix＋數字」的項目，不分大小寫（Windows）。
  - 從 registry 讀 core（`loadFrame`／`loadStacks`，`STACKS` 從 init.ts 匯入），不寫死 id；`--core` 給了不存在的 id 就列出可用的並結束。
  - 先跑 `docker info`，失敗就印「Docker 沒有在執行」並 exit 1。
  - 每個 core 依序做：init（`process.execPath` 跑 `skills/init/scripts/init.ts create "Real Run <id>" --core <id> --dir <專案>`）→ 專案裡 `just check` → `git status --porcelain` 必須是空的 → `git ls-files` 和 init 寫的檔案比對（`commitMismatch`）→（不論前面成敗，連拋例外也算失敗、照樣往下，只要專案裡有 `compose.yaml`）`docker compose down`。要顯示輸出的指令加 `2>&1`；git 的只讀 stdout。失敗就停在那一步，印出最後 40 行，換下一個 core。
  - 主控台：每個 core 印出專案與 log 路徑、init 輸出的 `✔`／`⚠`／`✘` 行、之後每一步的 ✔／✘；最後是摘要，每個 core 一行（✔／✘、專案路徑；綠的寫花了幾分鐘，紅的寫哪一步與 log 路徑）。
- [x] **Step 4：靜態閘門綠**（Global Constraints 的三個指令）
- [x] **Step 5：實機**
  - `DOCKER_HOST=npipe:////./pipe/none node scripts/real-run.ts`：馬上結束、exit 1、說 Docker 沒有在執行。
  - `node scripts/real-run.ts --core nope`：列出 `dotnet`、`hono` 並 exit 1。
  - `node scripts/real-run.ts`：兩個 core 都 ✔、exit 0；跑完 `docker ps -a` 沒有 `real-run-*` 的容器。（比對第一次跑就抓到 `next dev` 寫的 `apps/web/AGENTS.md`；web 的 `next.config.ts` 關掉它之後全綠，另一個 commit。）
- [x] **Step 6：改文件**（Files 列的四份），再跑一次靜態閘門
- [x] **Step 7：派 subagent 審查 ⓪ 的改動，修完後 commit**

```bash
git add scripts/real-run.ts scripts/real-run.test.ts CLAUDE.md .claude/skills/upgrade-stacks/SKILL.md docs/adding-a-stack.md docs/2026-12-12-slim-and-real-design.md docs/2026-12-17-slim-g-plan.md
git commit -m "feat(G0): scripts/real-run.ts builds a fresh project per core and runs every check"
```

---

### 段 1：規範瘦身＋lint 補強

先把規範裡機器擋得住的規則升成 error，`just check` 才會紅；再刪掉規範裡已經被擋的長文，改成一行「已擋」清單，讓 AI 第一次就寫對、不必靠 lint 來回。擋不住的規則留在規範裡，但寫短。

決定（技術）：
- 布林值前綴（is／has／should）、`.then()`、named export、`let` 只限迴圈、LINQ query syntax、一檔一型別：不硬擋，在規範留一行。前三項要嘛 lint 做不到、要嘛要列一長串框架例外，後三項沒有內建規則。
- 命名一律用工具內建的規則，不寫自訂規則。.NET 的命名要靠 `dotnet_diagnostic.IDE1006.severity = error` 才會在 build 時擋。

**Files:**
- Modify：`stacks/core/dotnet/skeleton/.editorconfig`、`stacks/core/dotnet/rules/csharp.md`；骨架被新規則抓到的 `Api/Program.cs`、`Tests/Fixtures/AppFactory.cs`、`Tests/Smoke/HealthSteps.cs`
- Create：`stacks/core/dotnet/skeleton/Tests/Architecture/SealedTests.cs`
- Modify：`stacks/core/hono/skeleton/biome.json`、`stacks/web/nextjs/skeleton/biome.json`、`stacks/frame/rules/typescript.md`
- Modify（改成用章節標題引用 typescript.md）：`stacks/core/hono/rules/hono-api.md`、`stacks/core/hono/skeleton/src/config.ts`；`stacks/web/nextjs/rules/nextjs-web.md` 刪掉指向設計文件的「（§7）」（專案裡沒有那份文件）
- Modify：`scripts/init.test.ts`（原本靠 `csharp.md` 的 namespace 範例確認規範的 placeholder 有填，改看 `typescript.md`）
- Modify（審查後）：`stacks/core/dotnet/skeleton/Tests/Architecture/SuppressionTests.cs`、`stacks/core/dotnet/rules/dotnet-api.md`
- Modify：`docs/2026-12-12-slim-and-real-design.md`（進度）

#### Task 1.1：.NET 補強

- [x] `.editorconfig` 的 `[*.cs]`：
  - `dotnet_diagnostic.IDE1006.severity = error`，並補齊命名規則：介面 `I`＋PascalCase；型別、方法、屬性、事件、區域函式 PascalCase；`const`（欄位與區域常數）與 `private static readonly` 欄位 PascalCase；其餘私有欄位 `_camelCase`（現有）；參數與區域變數 camelCase；型別參數 `T`＋PascalCase。
  - 這些由 `:suggestion` 改成 `:error`：switch expression、pattern matching、primary constructor、collection expression、expression-bodied（方法 `when_on_single_line`、屬性、lambda）。collection expression 的選項原本寫成 `csharp_style_prefer_collection_expression`，名稱不對、從沒生效，改成 `dotnet_style_prefer_collection_expression`。
  - 新增 `csharp_style_pattern_matching_over_as_with_null_check = true:error`。
  - `var` 的三條維持 suggestion（規範沒有這條約定）。
- [x] `Tests/Architecture/SealedTests.cs`：`Classes().That().AreNotAbstract()` 排除 `Program`、`{{PROJECT_NAMESPACE}}.Generated` 與 `{{PROJECT_NAMESPACE}}.Infrastructure.Data.Migrations`，`Should().BeSealed()`。static class 在 IL 是 abstract＋sealed，所以不在檢查範圍內。
- [x] `node scripts/real-run.ts --core dotnet` 全綠；骨架被新規則抓到的地方照規則改（4 個 lambda、1 個方法改成 `=>`）。
- [x] 一次性探測：在建好的專案放一個違規檔，`dotnet build` 或架構測試要紅在對的規則。違規內容：沒 sealed 的 public class、沒底線的私有欄位、switch statement、`new List<int>()`、單行的 block body、只做欄位賦值的建構子、`as` 之後 null 檢查。也要確認 `const` 與 `private static readonly` 寫 PascalCase 不會被擋。探完刪掉。
  - 結果：每條都紅在對的規則（IDE1006、IDE0066、IDE0078、IDE0019、IDE0028、IDE0300、IDE0022、IDE0025、IDE0053、IDE0290），該放行的都沒擋，positional record 的 PascalCase 參數也沒擋。sealed 測試只列出沒 sealed 的 class 與 record；abstract、static、C# 14 的 extension 區塊都不誤判。加一個 body 帶驗證屬性的 endpoint，`AddValidation()` 的 source generator 產生的 3 個 class 也不誤判。

#### Task 1.2：TS 補強（hono 與 web 的 `biome.json` 都改）

- [x] `suspicious.noVar: "error"`；`useNamingConvention` 由 `warn` 改成 `error`（保留物件屬性可用 CONSTANT_CASE）；`style.useFilenamingConvention`：`error`，`filenameCases: ["kebab-case"]`。
- [x] `node scripts/real-run.ts --core hono` 全綠（web 兩個 core 都有）。
- [x] 一次性探測：`var`、`Bad_Name`、`lower_type`、檔名 `ProbeFile.ts`，`pnpm lint` 都要紅。結果：兩端都紅在 `noVar`、`useNamingConvention`（兩處）、`useFilenamingConvention`。
- [x] shadcn 實測（同 B ④）：在全新 web 專案照規範加入 button、card、input、dialog、dropdown-menu、sidebar，web 的 lint 與 typecheck 仍綠；被新規則擋的話，在 web 的 `biome.json` 對 `components/ui/**`、`hooks/**` 放行（比照 ESLint 現有的例外）。結果：仍綠（只有 B ④ 就有的 `document.cookie` 警告），不用放行。

#### Task 1.3：規範瘦身

- [x] `typescript.md`：刪掉 lint 已擋的段（type vs interface、enum、const／let／var、箭頭函式、`!`、`import type`、import 排序、floating promise、命名表），在開頭加一段「lint 已擋」清單。留下：satisfies／`// CAST:`、discriminated union、`??` 不掩蓋錯誤、readonly 與不原地修改、繼承最多一層、named export、async／await、分層 Result、Side Effect 邊界、factory 注入、輸入驗證、布林值前綴、例外清單、Node 直跑的 TS、依賴版本。章節不再編號，引用一律寫標題。
  - 速查表整張刪掉：已擋的列進了清單，其餘每列在各段都有。
  - `declare global`／`declare module` 可用 `interface` 的例外刪掉：已安裝的 `consistent-type-definitions` 在那裡照樣報錯（只是不給自動修正），規則又不能用註解關，這個例外從來用不到。function overload 必須用 `function` 的例外也一樣（`func-style` 照樣擋），一併刪掉。
- [x] `csharp.md`：刪掉 sealed 一節、現代語法一節、命名表與 SOLID 表，在開頭加一段「build 與架構測試已擋」清單。留下：record 與 `required`＋`init`、primary constructor 參數不重新賦值、LINQ method syntax、一檔一型別、Async、Null、`dynamic`（併進核心原則）、端點風格、錯誤處理、EF Core、例外清單。章節不再編號。
  - 例外清單刪掉「step definitions 不強制 `sealed`」：骨架的 step 本來就是 `sealed`，Reqnroll 照樣綁得到，架構測試也只看 Api。
- [x] 改用章節標題引用：`hono-api.md` 的 4 處（原 §4、§9、§10、§14）、`config.ts` 的註解（原 §7）。
- [x] 靜態閘門綠。

#### Task 1.4：收尾

- [x] `node scripts/real-run.ts` 全綠 → 派 subagent 審查 → 修完 commit；設計文件記下段 1 完成與探測結果。
  - 審查（修完就能 commit）後的修正，各自探測過：
    - `[GeneratedCode]` 放在手寫的 class 上，分析器就整個跳過它（build 照樣綠）。`SuppressionTests` 加上它，和 `<auto-generated>` 一樣擋。
    - collection expression 改成 `when_types_loosely_match`：`true` 只管型別完全相同的情況，`IReadOnlyList<T>` 接 `new List<T>` 或 `.ToList()` 都擋不到，而規範正好推薦 `IReadOnlyList<T>`。
    - Biome 升成 error 之後，物件的鍵與型別屬性只准 camelCase、CONSTANT_CASE，連 `{ Pending: 'PENDING' } as const`、`Authorization` header、OAuth 的 `grant_type` 都會擋，又不能用註解關。這兩種改成四種常見格式都可以，混搭的 `User_name` 和 snake_case 的變數照樣擋。
    - 兩份規範的「已擋」清單照實寫：屬性與 lambda 只要寫得成 `=>` 就要寫（不論幾行），只有方法限一行；`const` 與 `static readonly` 欄位用 PascalCase；常數寫 `MaxRetryCount`；sealed 也管 record。TS 的清單只寫真的擋的（snake_case、型別大小寫），其餘命名留在正文。
    - SOLID 表刪掉後，`NotImplementedException` 這條沒有別處擋，暫時留一行在 `csharp.md`，第 ② 段用 BannedApiAnalyzers 禁掉後再刪。
    - `dotnet-api.md` 的目錄樹加上 `SealedTests.cs`。

---

### 段 2：① 錯誤、追蹤與維運

照設計文件 §G ① 做。不加套件：.NET 用內建的 health check、request timeout、JSON console log；Hono 用內建的 console 與 `hono/timeout`。分批做，每批 real-run 全綠才往下；整段做完派 subagent 審查，修完再 commit。

決定（技術）：
- **ProblemDetails**：`type`、`title`、`status`、`detail`、`traceId` 必有，`errors` 只在有欄位錯誤時出現。`detail` 一定有，web 才能照原樣顯示。
- **基礎設施錯誤的固定文字**（介面語言 zh-TW，兩個 core 一字不差）：

  | 狀態 | `detail` |
  | --- | --- |
  | 400（格式錯、欄位錯） | 送出的資料有誤，請檢查後再試。 |
  | 404 | 找不到要求的資源。 |
  | 405 | 不支援這個操作。 |
  | 409（唯一鍵、外鍵） | 資料和現有的資料衝突，請確認後再試。 |
  | 409（版本不符） | 資料已被其他人修改，請重新整理後再試。 |
  | 413 | 送出的資料太大。 |
  | 415 | 不支援這種資料格式。 |
  | 429 | 請求太頻繁，請稍後再試。 |
  | 500 | 系統發生錯誤，請稍後再試。 |
  | 503（`/health/ready`） | 服務暫時無法使用，請稍後再試。 |
  | 504（逾時） | 處理時間太長，請稍後再試。 |

  業務的拒絕（AI 依驗收寫的 404、409 等）照樣自己寫 `detail`；上表只在沒寫時補上。
- **追蹤編號**：W3C trace id（32 個小寫十六進位字元）。.NET 取 `Activity.Current.TraceId`，在 DI 換掉 hosting 用的 `DistributedContextPropagator`，不讀請求帶來的 trace context（送出去的照舊）；Hono 每個請求在第一個 middleware 用 `randomBytes(16)` 產生。每個回應都帶 `X-Request-Id`。
- **健康檢查**：`/health` 回契約的 `Health`；`/health/ready` 跑 `SELECT 1`，結果重用 1 秒，成功回 200 `Health`、失敗回 503 ProblemDetails。兩個都不限流、不記 log。
- **log**：每行一個 JSON，欄位名各平台照自己的。Hono 自己寫：`time`、`level`、`traceId`，請求再加 `method`、`route`（路由樣板，沒對到路由時是 `null`）、`status`、`durationMs`。.NET 用內建的 JSON console formatter：`Timestamp`、`LogLevel`、`Category`、`Message`，值在 `State`（`Method`、`Route`、`Status`、`DurationMs`、`TraceId`）。例外再加錯誤細節。資料庫錯誤只記代碼與約束名稱（Drizzle 把參數寫在訊息裡）。.NET 在受保護的 `appsettings.json` 關掉 EF Core 記失敗 SQL 的兩個類別（`Database.Command`、`Update`），例外由 `AppExceptionHandler` 記（查詢逐筆讀取結果時失敗，EF Core 另記一行）；`ConfigureWarnings` 會被 SuppressionTests 擋，所以不用它。
- **逾時**：每個請求 30 秒，逾時回 504 ProblemDetails。Hono 的連線池：等連線 15 秒（和 Npgsql 的預設一樣，也管等空出來的連線）、查詢逾時 30 秒（`statement_timeout`；`query_timeout` 35 秒，管連線斷掉），連線數上限讀 `DATABASE_POOL_MAX`（預設 10）；.NET 寫在連線字串（`Timeout`、`Command Timeout`、`Maximum Pool Size`），規範記下來。
- **欄位訊息的語言**：Hono 的 schema 驗證用 Zod 的 zh-TW 訊息（`z.config(z.locales.zhTW())`）；.NET 的是框架的英文，先不翻。.NET 的 `AppValidationException` 的 `detail` 用 400 的固定文字（它的 message 是寫死的英文）。
- **`no-store`**：回應沒設 `Cache-Control` 時補 `no-store`。
- **409**：唯一鍵（23505）與外鍵（23503）由基礎設施轉 409，`detail` 用上表、約束名稱只進 log；.NET 的 `DbUpdateConcurrencyException` 也轉 409。唯一索引要對到請求欄位時，在表定義旁寫明（.NET：EF Core 索引的 annotation，`ReportsConflictOn("email")`，不進 migration；Hono：schema 檔裡、表的旁邊呼叫 `reportConflictsOn(users, { users_email_unique: 'email' })`，寫錯索引名稱啟動就失敗），基礎設施把那個欄位放進 `errors`。
- **`just audit`**：frame 宣告 `pnpm audit`，.NET stack 再加 `dotnet package list --vulnerable --include-transitive`；只列出、不讓檢查變紅。/build 收尾呼叫它是 C 的事，這段只做指令。
- **供應鏈**：frame 的 `pnpm-workspace.yaml` 明寫 `minimumReleaseAge: 1440`（明寫才是嚴格模式）與 `trustPolicy: no-downgrade`；兩個 csproj 加 `WarningsNotAsErrors` NU1900–NU1905。

2.1–2.3 的程式互相牽動（每個 ProblemDetails 都要帶追蹤編號），一起做、一起驗。

#### Task 2.1：契約、健康檢查與固定文字
- [x] 契約：`ProblemDetails` 加 `traceId`、`detail` 改必有；`/health/ready`（200 `Health`、503 `ProblemDetails`）。
  - `errors` 改成選填、不再可為 null（只在有欄位錯誤時出現）。`/health/ready` 不會回 4xx，`.redocly.lint-ignore.yaml` 放行它的 `operation-4xx-response`。
- [x] 兩個 core：`/health` 回契約型別；`/health/ready`；固定文字補進每個 ProblemDetails。
- [x] 資安基線：資料庫正常時 `/health/ready` 回 200；未知路由的 404 帶固定的 `detail`。
  - 每個 ProblemDetails 的步驟都多驗：`detail` 不是空的、`traceId` 是 trace id 而且等於 `X-Request-Id`。
- [x] real-run 全綠。
  - 一次性探測：沒有資料庫時 `/health/ready` 回 503 ProblemDetails（固定文字），兩個 core 都是；.NET 的檢查失敗不寫 error log。

#### Task 2.2：追蹤編號與 JSON log
- [x] 兩個 core：`X-Request-Id`＝`traceId`；.NET 不採用請求的 `traceparent`；每個請求一行 JSON log、例外也是 JSON、資料庫錯誤只記代碼與約束；健康檢查不記。
- [x] 資安基線：`X-Request-Id` 與 `traceId` 相同；請求帶了 `traceparent`，回應的編號不是它。
  - 突變測試：拿掉 .NET 換 propagator 的那行，「client 不能指定追蹤編號」的 scenario 變紅。
- [x] real-run 全綠；一次性探測：`just dev` 打幾個請求看 log 的形狀、故意弄一個資料庫錯誤看 log 不含資料值。
  - 結果：.NET 每個請求一行（`State` 裡有 `Method`、`Route`（樣板，例如 `/slow/{id}`；沒對到是 null）、`Status`、`DurationMs`、`TraceId`），500 多一行帶例外與 stack 的 error，409 多一行 `Data conflict 23505 on probe_code_unique`；Hono 的請求行與衝突行（`code`、`constraint`）同樣不含值。故意的唯一鍵衝突：回應不含表名、索引名稱與資料值；log 只有代碼與約束名稱，沒有資料值。

#### Task 2.3：逾時、連線池與 `no-store`
- [x] 兩個 core 的請求逾時；Hono 的連線池設定與 `DATABASE_POOL_MAX`；.NET 的連線字串寫進規範。
- [x] `no-store`；資安基線：回應帶 `Cache-Control: no-store`。
  - 例外轉成的錯誤回應照舊是 `no-cache,no-store`（框架清掉 header 後加的），不被 `no-store` 蓋掉。
- [x] `security.md` §6 的框架錯誤清單補上逾時。
  - §6 整段改寫：不再分 Development／Production，`detail` 的來源分「業務的拒絕」與「基礎設施的錯誤」兩列；框架錯誤也補上 405、429。
- [x] real-run 全綠；一次性探測：故意慢的 endpoint 回 504 ProblemDetails。
  - 結果：兩個 core 都在約 30 秒（30014、30015 ms）回 504 ProblemDetails（固定文字、`no-store`）。

#### Task 2.4：資料衝突回 409
- [x] 兩個 core 的轉換（含唯一索引對應欄位、約束名稱進 log）；各一個不依賴業務資料表的測試（測試自己建表、觸發真的錯誤）。
  - 測試的表放在自己的 schema（`conflict_probe`），每個 scenario 前清空 public 的 hook 碰不到它。.NET 用 `WithWebHostBuilder` 加一個 DbContext 與 `IStartupFilter` 的 endpoint，跑在 app 自己的例外處理之內；Hono 在 scenario 的 app 上加一條路由。
  - .NET 的對應寫在索引的 annotation，實測不進 migration（改值時 `has-pending-model-changes` 也說沒有變更）；Hono 在 schema 檔呼叫 `reportConflictsOn`，實測 drizzle-kit 讀得了這種 schema 檔、照樣產出唯一索引。
- [x] 規範：寫明唯一索引怎麼對應欄位、AI 不自己抓資料庫例外。
  - 另寫明：外鍵衝突（引用不存在的資料）一樣回 409，驗收要 404 時先查再新增；Hono 包進 `Result` 的資料庫錯誤丟回例外時要帶 `cause`。
- [x] real-run 全綠。

#### Task 2.5：`just audit` 與供應鏈設定
- [x] registry 加 `audit`、frame 與 .NET stack 宣告指令、justfile 加 `audit`；check-registry 與 init.test 跟著改。
  - init 在每行前加 just 的 `-`：一行失敗不擋下一行，`just audit` 也不算失敗。`adding-a-stack.md` 補上 `audit`。
- [x] `minimumReleaseAge`、`trustPolicy`、`WarningsNotAsErrors`。
- [x] real-run 全綠；`just audit` 在兩個專案都跑得出結果。
  - 結果：兩個專案的 `just audit` 都 exit 0。.NET 專案：pnpm 7 個（1 critical、5 high、1 moderate，全在 `@hey-api/openapi-ts` 帶進來的 `cross-spawn`、`js-yaml`、`semver`），NuGet 沒有；Hono 專案多一個 moderate（drizzle-kit 帶進來的 `esbuild`）。都是開發時的工具，要不要升版由使用者用 `/upgrade-stacks` 決定。

#### Task 2.6：收尾
- [x] 規範（`dotnet-api.md`、`hono-api.md`、`security.md`）照實寫、刪掉被模板取代的條文；設計文件記進度。
  - `csharp.md` 刪掉舊的 `AppExceptionHandler` 全文，改成對照表；techstack 的錯誤格式與日誌兩列；受保護清單加 .NET 的 `Observability/**` 與 Hono 的 `db/client.ts`、`db/conflicts.ts`。
- [x] real-run 全綠 → subagent 審查 → 修完 commit。
  - 審查（修完才能 commit）找到的，都先寫會紅的測試或探測再修：
    - Hono 的查詢失敗不是資料庫回的錯誤時（連不上、等不到連線、`query_timeout`），500 的 log 帶著 Drizzle 的錯誤訊息，裡面列著參數的值。探測：資料庫連不上時新增一筆，修前 log 有 `params: …,carol@example.com,c`；修後只記查詢本身（值都是佔位符）與底層錯誤 `connect ECONNREFUSED`，資料庫回的錯誤記代碼與表、欄位、約束名稱。`query_timeout` 改成 35 秒，讓資料庫的 `statement_timeout` 先停（探測：`pg_sleep(40)` 在 30 秒回 504，接著一行只有查詢與 `57014` 的 log）。
    - .NET 的 `ExecuteUpdate`／`ExecuteDelete` 不包成 `DbUpdateException`，直接丟 `PostgresException`，衝突原本回 500。資安基線加「刪除還被引用的資料回 409」（.NET 的測試 endpoint 用 `ExecuteDeleteAsync` 刪），修前紅、修後綠；唯一索引對應的欄位改從 model 找。
    - 資安基線再加：未知路由的 `detail` 是固定文字；資料庫連不上時 `/health/ready` 回 503（兩個 core 各自換一個連不上的資料庫）。突變測試：檢查永遠回 ready 時，兩個 core 都只有這個 scenario 紅。
    - Hono：`onError` 每種錯誤都丟掉 route 設的標頭（原本只有 500；探測：409 不再帶 route 設的 `Set-Cookie`）；`reportConflictsOn` 也認唯一約束與欄位的 `.unique()`，名稱不在表上就在載入時停下；`server.ts` 改記 JSON log，關閉流程改用 `async`／`await`（規範不准 `.then()`；探測：連續兩個訊號只關一次、exit 0）。
    - .NET：readiness 改從連線池拿連線跑 `SELECT 1`（`CanConnect` 開的是池外的新連線），`Database.Connection` 類別的 log 也關掉（探測：Production、資料庫連不上時回 503、約 2 秒、沒有 error log）；`RequestLog` 沒有 `Activity` 時自己產生同格式的編號，例外穿過 handler 也記一行。
    - `security.md` §6 的框架錯誤清單拿掉 405（Hono 方法不符回 404）；外鍵衝突寫明含刪除還被引用的資料。兩個 core 規範的 log、健康檢查、資料衝突、連線池各列照實改。
  - 確認審查（只看上面的修正）：「修完就能 commit」，五個小地方，修法同樣先探測：
    - .NET：slice 自己建的 context（`await using`）在例外到 handler 前已 dispose，`entry.Context.Model` 丟 `ObjectDisposedException`，衝突回 500。改用 `entry.Metadata.Model`；資安基線的測試 endpoint 改成自己建、自己 dispose context（修前唯一鍵與外鍵兩個 409 scenario 紅、修後 13 個全綠），之後就由基線守住。
    - Hono：`cause` 串成環時 `causeOf` 無限迴圈，在 `onError` 裡卡死整個程序。改成遇到看過的錯誤就停（探測：修前逾時、修後回 `undefined`）。
    - `hono-api.md` 安全標頭不是第一個 middleware（`requestLog` 才是）；`security.md` §6 的版本不符只有 .NET 有，Hono 的在第 4 段隨樂觀鎖加上；`server.ts` 關閉順序的註解寫反了。
    - 另記：Hono 以連線參數送 `statement_timeout`，core 前面放 PgBouncer 時預設會被拒絕連線；部署未定，記進 `重構計畫.md` §10。

---

### 段 3：② 設定與時間

照設計文件 §G ② 做。加兩個套件（使用者 2026-12-18 確認）：Api 加 `Microsoft.CodeAnalysis.BannedApiAnalyzers` 5.6.0，Tests 加 `Microsoft.Extensions.TimeProvider.Testing` 10.11.1。TimeProvider.Testing 已有 11.1.0（2026-12-08，也支援 net10.0），使用者確認的是 10.11.1，照確認的加；升版由 `/upgrade-stacks` 提。

決定（技術）：
- **設定**：
  - .NET 改用 Options：`Infrastructure/Settings/AppSettings.cs` 綁整份設定，`[ConfigurationKeyName]` 對到環境變數名（`ConnectionStrings:DefaultConnection`、`CORS_ORIGIN`、`BODY_LIMIT_BYTES`、`RATE_LIMIT_PER_SECOND`）。`Security:BodyLimit:MaxSize` 改名 `BODY_LIMIT_BYTES`，和 Hono 一樣。用 DataAnnotations 驗證、`ValidateOnStart`，不合法就拒絕啟動並說明原因。預設值寫在類別裡，和 Hono 的 Zod 預設一樣。
  - CORS、Kestrel、限流、413 都在 `Build()` 之後才從 options 讀，測試要改設定也不必再擠進 `CreateHost`。
  - 只有 Program.cs 讀設定：
    - `BannedSymbols.txt` 禁 `Environment.GetEnvironmentVariable(s)`。
    - 架構測試擋 Features 與 Domain 依賴 `Microsoft.Extensions.Configuration`（BannedApiAnalyzers 不能限定命名空間）。業務程式拿 `IOptions<AppSettings>`。
  - Hono 的 `config.ts` 本來就驗證；lint 擋 `src/` 裡的 `process.env` 與 `node:process` 的 `env`。`server.ts` 例外，它把 `process.env` 交給 `loadConfig`。
  - web：`lib/config.ts` 用 Zod 驗證 `NEXT_PUBLIC_API_BASE_URL`。`instrumentation.ts` 在伺服器啟動時載入它，所以位址錯了 `next dev`／`next start` 一開始就停；`next build` 產生頁面時載入它，一樣停下。不從 `next.config.ts` 匯入：`just check` 的 `next typegen` 也載入它，卻不讀 `.env.development`（實作時發現）。`lib/api.ts` 從它拿位址。lint 擋 `lib/config.ts` 與根目錄設定檔以外的 `process.env`。
- **時鐘**：
  - .NET 注入 `TimeProvider`。`BannedSymbols.txt` 禁 `DateTime.Now`／`UtcNow`／`Today`、`DateTimeOffset.Now`／`UtcNow` 與 `TimeProvider.System`。Program.cs 註冊自己的 `SystemClock`：`TimeProvider` 的子類別，成員本來就讀系統時鐘，所以 `TimeProvider.System` 不必開例外。
  - Hono：`AppDeps` 加 `clock`（`now()`、`today()`，`infrastructure/time/clock.ts`），`server.ts` 給系統時鐘。lint 在 `features/`、`domain/` 擋 `Date.now()`、不帶參數的 `new Date()`／`Date()` 與 `Temporal.Now`。
- **業務時區**：
  - init 加專案常數 `{{BUSINESS_TIME_ZONE}}`（`Asia/Taipei`），寫進 .NET 的 `AppSettings`、Hono 的 `config.ts`、web 的 `lib/config.ts` 與 `techstack.md`。
  - 「今天」：.NET 用 `time.GetBusinessToday()`（`DateOnly`，`Infrastructure/Time/BusinessTime.cs`），Hono 用 `clock.today()`（`YYYY-MM-DD`，Temporal 算）。
  - .NET 從機器的時區資料找業務時區，容器映像可能沒有（例如 Alpine）：`AppSettings` 啟動時就檢查找不找得到，找不到就拒絕啟動並說明原因，而不是第一個要算日期的請求才 500（實作時補上）。Node 自帶時區資料，不必檢查。
- **讀本機時區的寫法**（.NET 在 Windows 上換不了測試的時區）：`BannedSymbols.txt` 禁 `TimeZoneInfo.Local`、`TimeProvider.LocalTimeZone`／`GetLocalNow`、`DateTime.ToLocalTime`／`ToUniversalTime`、`DateTimeOffset.ToLocalTime`／`LocalDateTime` 與 `TimeZoneInfo.ConvertTimeToUtc(DateTime)`。沒帶時區的 `DateTime` 也會被當成本機時間，所以一併禁：`new DateTimeOffset(DateTime)`、`DateTime` 隱含轉成 `DateTimeOffset`（賦值、參數、比較都算）、`TimeZoneInfo.ConvertTime(DateTime, TimeZoneInfo)` 與 `ConvertTimeBySystemTimeZoneId(DateTime, string)`（實作時補上；BannedApiAnalyzers 連隱含轉換都認得）。
- **測試**：
  - 「現在時間是 "yyyy-MM-dd HH:mm"」是業務時區的那一分鐘。兩個 core 都只收這個格式：feature 兩個 core 共用，格式不合在兩邊都是未定義的 step。
  - 沒設時間的 scenario 停在 2000-01-01T00:00Z（FakeTimeProvider 的起點，Hono 照抄），不讀真的時間：scenario 裡寫的日期過了，測試也不會變紅。
  - .NET：`AppFactory.Clock`（每個 scenario 一個 FakeTimeProvider）換掉 `TimeProvider`；step 用 `AdjustTime`，可以往回調。
  - Hono：world 的 `now`，hooks 給 app 的時鐘讀它；hooks 一開頭設 `TZ=UTC`。
  - web：Playwright 的 Next 伺服器 `TZ=UTC`，瀏覽器 `timezoneId: 'UTC'`。
  - 基線 `specs/baseline/core/clock.feature`：當地 00:30 與 23:30 兩個時刻，「今天」都是那一天。
    - 結果和業務時區是哪一個無關。
    - 執行環境的時區和業務時區差 30 分以上時，「今天」用錯時區，兩個時刻至少有一個會算錯日期。
- **`NotImplementedException`**：`BannedSymbols.txt` 以 `T:` 禁掉，`csharp.md` 刪掉那行。
- §G 還寫「架構測試擋」的條文，改成 BannedApiAnalyzers 的寫法；只有限定命名空間的規則留在架構測試。

#### Task 3.1：.NET
- [x] 加套件與 `BannedSymbols.txt`（Api）、`SystemClock`、`AppSettings`＋Options、`BusinessTime`；架構測試：Features、Domain 不依賴設定。
  - 實作時補上：沒帶時區的 `DateTime` 轉換再禁四條（共 23 條）；業務時區找不到就拒絕啟動。
- [x] AppFactory 的 FakeTimeProvider；「現在時間是」（`Tests/Fixtures/ClockSteps.cs`）與基線的 step。
- [x] 一次性探測：
  - 每條禁用都紅在 RS0030。
  - Features 注入 `IConfiguration`，架構測試紅。
  - `CORS_ORIGIN=*`、`RATE_LIMIT_PER_SECOND=0`、`BODY_LIMIT_BYTES=0`、Production 沒有連線字串：都拒絕啟動並說明原因。
  - 結果：23 條禁用逐條寫一次都是 RS0030（隱含轉換在賦值、參數、比較裡都抓得到；帶 offset 的寫法照樣能用）。Features 的類別注入 `IConfiguration`，架構測試紅。上面四種設定，加上 `CORS_ORIGIN=https://*.example.com`、`BODY_LIMIT_BYTES=abc` 與找不到的業務時區（常數改成 `Mars/Olympus`），都拒絕啟動並說明原因。
- [x] 突變：`GetBusinessToday` 改算 UTC 的日期，基線紅。
  - 結果：00:30 的例子紅（2026-01-30 ≠ 2026-01-31）。

#### Task 3.2：Hono
- [x] `clock.ts`、`AppDeps.clock`、`server.ts`、`BUSINESS_TIME_ZONE`；tsconfig 加 `ESNext.Temporal`；lint 擋 `process.env` 與讀系統時間；world、hooks、step；`TZ=UTC`。
- [x] 一次性探測：feature 裡寫 `Date.now()`、`new Date()`、`Date()`、`Temporal.Now.instant()`、`process.env.X`、`import { env } from 'node:process'`，lint 都紅。
  - 結果：feature 與 domain 各寫一次，lint 12 個錯誤；帶參數的 `new Date('…')` 不擋。
- [x] 突變：`today()` 改算 UTC 的日期，基線紅。
  - 結果：00:30 的例子紅。改算機器時區的日期（`toLocaleDateString`）也紅；拿掉 hooks 的 `TZ=UTC` 再跑同一個突變就全綠：開發機在台北時看不出這種錯，`TZ=UTC` 不能拿掉。

#### Task 3.3：web
- [x] `lib/config.ts`、`lib/api.ts`、`instrumentation.ts` 載入設定、lint、Playwright 的時區。
- [x] 一次性探測：`app/` 裡讀 `process.env`，lint 紅；`NEXT_PUBLIC_API_BASE_URL=not-a-url` 時 `next dev` 一開始就停並說明原因。
  - 結果：lint 紅。位址錯時 `next dev` 還沒收到請求就停下（exit 1）並說明原因，`next build` 在產生 `/backend-status` 時停下並說明原因；位址正確時 `next dev` 照常啟動。

#### Task 3.4：init、規範與文件
- [x] init 加 `{{BUSINESS_TIME_ZONE}}`，`init.test.ts` 跟著加斷言。
- [x] 規範：
  - `csharp.md`：刪 `NotImplementedException` 那行，已擋清單加禁用的 API。
  - `dotnet-api.md`、`hono-api.md`、`nextjs-web.md`：設定、時鐘與「今天」。
  - `typescript.md`：Side Effect 那節改指注入的時鐘。
- [x] `stack.ts`：受保護清單加設定、時鐘、`BannedSymbols.txt` 與 step；techstack 加一列。
- [x] 設計文件 §G 的條文對齊，並記下進度。
  - ② 的條文已對齊；③④ 寫「架構測試擋」的條文，在各自那段實作時對齊（BannedApiAnalyzers 管整個專案、不能限定命名空間，哪些搬得過去要實作時才知道）。`adding-a-stack.md` 補上 core 的時鐘基線。

#### Task 3.5：收尾
- [x] real-run 全綠 → subagent 審查 → 修完 commit → push。
  - 第一次 real-run 全綠（.NET 3 分鐘：架構測試 7、scenario 15、web 2；Hono 2 分鐘：scenario 15、web 2）。
  - 審查（修完就能 commit），修正都先寫會紅的探測：
    - 必修：「現在時間是」給 FakeTimeProvider 的時間帶著 +08:00，它照存，`GetUtcNow()` 回的就不是 UTC。業務程式用 `GetUtcNow().DateTime` 算「今天」，基線照綠（探測：這個突變 2 個 scenario 都過），正式環境卻差 8 小時；寫進資料庫在測試裡反而 500（Npgsql 只收 UTC）。step 改成先轉 UTC：同一個突變紅、原碼綠。
    - 「現在時間是」改用 `[StepDefinition]`：Reqnroll 依關鍵字綁定，寫在 When 原本是未定義的 step（cucumber-js 不分關鍵字）。探測：When 裡的「現在時間是」照跑。
    - 規範與註解照實寫：`typescript.md` 的時鐘那句限定後端，web 的規範補上跟時間有關的業務規則由 core 判斷；`NEXT_PUBLIC_` 的值在 build 時就寫進程式，擋下錯誤位址的是 `next dev` 與 `next build`，`next start` 時才改沒有用；拿掉「測試跑在另一個時區」（.NET 不成立，靠的是禁用 API）、Hono 的 step「也驗了 app 拿到時間」（它只讀 world 的時鐘）與提到另一個 core 的註解（產生的專案只有一個 core）；`dotnet-api.md` 的 AppDbContext 不再「延遲取得 connection string」。
    - 部署記進 `重構計畫.md` §10：.NET 的映像要帶時區資料（Alpine 與 chiseled 預設沒有）。
  - 修完後 real-run 全綠（兩個 core 各 2 分鐘，數量同上）。
- 帶到後面：NSwag 的 `dateType` 改成 `System.DateOnly`（③ 的日期型別）。契約的 `format: date` 現在產生 `DateTimeOffset`，產生的 converter 用 `DateTimeOffset.Parse`，沒帶 offset 的字串依伺服器的時區解讀。和 ④ 的時間解析（只收 `Z`）一起在第 5 段做；產生的程式也受 `BannedSymbols.txt` 檢查，要先改 `dateType` 才能禁 `DateTimeOffset.Parse`。

---

### 段 4：③ 資料存取

照設計文件 §G ③ 做。加一個套件（使用者 2026-12-18 確認）：.NET 的 `EFCore.NamingConventions` 10.0.1。

決定（技術）：
- **snake_case**：.NET 用 `UseSnakeCaseNamingConvention()`（實測表、欄位、外鍵、索引都轉）；Hono 在 drizzle client 與 `drizzle.config.ts` 設 `casing: 'snake_case'`。
  - .NET 不在 `AppDbContext` 加 `DbSet`（slice 用 `db.Set<T>()`），表名照 DBML 寫在設定類別的 `ToTable`。`AppDbContext` 從此不必改，列入受保護。
  - `AppFactory` 不再自己註冊 DbContext：第 3 段起連線字串從 `AppSettings` 拿，測試給的設定就生效，snake_case 與時間的攔截器也只設一處（Program.cs）。
- **型別**：
  - .NET 全域把列舉存成文字（`Properties<Enum>().HaveConversion<string>()`，實測產生 `text`），`DateOnly` 存 `date`、`DateTimeOffset` 存 `timestamp with time zone`。
  - Hono 用 lint 擋 `pgEnum`。
  - 時間有沒有帶時區，由下面的資料庫檢查擋，兩個 core 一樣。
- **時間欄位與版本**：
  - .NET：`SaveChanges` 的攔截器從注入的 `TimeProvider` 填 `CreatedAt`／`UpdatedAt`，更新時不准改 `CreatedAt`；有 `Version` 的實體新增時填 1，並自動設成並行檢查的欄位（`version` 對不上就是 `DbUpdateConcurrencyException`，第 2 段已轉 409）。
    - 更新帶版本：`.AsTracking()` 讀出來、改、`db.ExpectVersion(entity, request.Version)`。沒追蹤的資料丟錯說明（實測沒追蹤時 `SaveChanges` 什麼都不寫、也不報錯）。`ExpectVersion` 設好要檢查的版本與要寫的版本（加一）：只改到子列時父層自己的欄位沒變，EF Core 本來不更新父層，版本也就沒檢查（第一次審查補上）。有 `Version` 的資料沒經過它就存檔，攔截器丟錯並指向它；app 自己的修改帶讀到的 `entity.Version`（第二次審查補上：漏呼叫，或把請求的版本直接設給 `Version`，版本檢查都會悄悄失效）。
    - 更新時改到 `CreatedAt` 就丟錯說明。原本突變測試顯示讀出來再改的寫法不會動到它，拿掉了；第一次審查找到 `db.Update(new …)` 會把它寫成 0001-01-01，加回來。第二次審查：已追蹤的資料再 `db.Update` 會把每個欄位標成修改，值沒變的 `CreatedAt` 改成不寫、不丟錯；值變了或是預設值才丟錯。
    - 一次更新多筆：模板的 `ExecuteStampedUpdateAsync`，會一併更新 `updated_at` 與 `version`。`ExecuteUpdate`／`ExecuteUpdateAsync` 在 `BannedSymbols.txt` 禁掉，只有放那個寫法的檔案在受保護的 `.editorconfig` 放行。用 build 擋，不用架構測試：async 方法的呼叫在編譯器產生的型別裡，BannedApiAnalyzers 在原始碼上就抓得到。
  - Hono：共用欄位定義 `timestamps`、`versioned`（`infrastructure/db/rows.ts`），和 .NET 一樣自動填、slice 不寫。schema 檔裡自己寫這三個欄位（用它們的 key 或欄位名稱）、讀時鐘，都由 lint 擋（審查補上：手寫的 `$defaultFn(() => new Date())` 讀系統時鐘，lint 與基線原本都綠）。
    - 時間在 ORM 層從 app 的時鐘填（`createApp` 把 `deps.clock` 交給它），同一個 statement 只讀一次時鐘，新增的兩個時間一樣（審查補上）；`version` 新增時是 1、每次更新在 SQL 裡加一；一次更新多筆也一樣。
    - 原本想讓漏填時在執行時丟錯、由 slice 寫 `...created(clock)`。實測 drizzle 0.45 的更新不管有沒有給值都會呼叫 `$onUpdateFn`（`pg-core/dialect.js` 的 `buildUpdateSet`），丟錯會讓每個更新都失敗，所以改成自動填。
  - 兩個 core 的資料庫都不設預設值（時間不用 `now()`）。
- **樂觀鎖**：
  - .NET 見上。
  - Hono 加 `updateVersioned(db, table, id, version, values)`：`where 主鍵 and version`（表的單欄主鍵，名稱不限，例如 `product_id`；審查補上；body 裡的主鍵與時間不寫進去，第二次審查補上），沒更新到就查這筆在不在，在就丟 `VersionConflict`（`onError` 回 409，固定文字和 .NET 一樣），不在就回 `undefined`（slice 回 404）。`security.md` §6 改成兩個 core 都有。
- **刪除被引用的資料**：.NET 拿掉 EF Core 的 `CascadeDeleteConvention`（實測外鍵變成 NO ACTION，刪除被引用的資料由資料庫擋、第 2 段已轉 409）；要連帶刪除在設定類別明寫 `OnDelete(DeleteBehavior.Cascade)`。Hono 的 drizzle 預設就是 NO ACTION。
- **資料庫檢查**（基線 `specs/baseline/core/data-conventions.feature`，兩個 core 用同一組 SQL 查套完 migration 的測試資料庫）：
  - 每張表都有 `created_at`、`updated_at`：帶時區、必填、沒有預設值。
  - 沒有不帶時區的時間欄位。
  - `version` 是必填、沒有預設值的整數。
  - 每個外鍵都有以它的欄位開頭的索引。
  - 查所有 schema，資料庫自己的與測試自己的（名稱 `_probe` 結尾）除外；名稱 `__` 開頭的表（migration 歷史）與 view 不查；不帶時區的時間也查陣列（第二次審查補上：原本只查 `public`，放在別的 schema 的表整個漏掉）。
  - 骨架沒有表，這些檢查在 /build 加表後才有作用，靠探測確認會紅。
- **基線的時間與版本**（`specs/baseline/core/row-stamps.feature`）：
  - 照第 2 段資料衝突的做法，測試自己在 `row_probe` schema 建表、掛測試用的 endpoint，走模板的寫法：
    - 新增時的時間是 scenario 設的時間、版本 1。
    - 更新後時間跟著動、版本加一；沒改到自己的欄位也一樣（審查補上，子列靠它）。
    - 帶舊版本更新回 409，資料不動。
    - 一次更新多筆，時間與版本也跟著動。
  - .NET 的 probe 表放進 `AppDbContext` 自己的 model（`RowProbeModel`），命名、攔截器與慣例都是 app 的：Program.cs 或 `AppDbContext` 拿掉其中任何一個，這裡就紅（第二次審查補上：原本 probe 自己呼叫 `DataConventions`，`AppDbContext` 拿掉時照綠）。probe 表有一個列舉欄位（text）。表用明寫的 SQL 建、欄位名照慣例寫，命名的設定被拿掉時一樣紅。
  - PUT 送回整筆（另一個主鍵、舊的時間），檢查它們不被寫進去（第二次審查補上）。
- **交易**：
  - Hono lint：交易的 callback 裡用 `db`（該用 `tx`；屬性名稱不算，`save({ db: tx })` 照樣可以）；callback 要寫在呼叫裡，用名稱傳進去 lint 看不到裡面（第二次審查補上）；`sql` 樣板裡寫 BEGIN／COMMIT／ROLLBACK／SAVEPOINT。
  - .NET：`BannedSymbols.txt` 禁 EF Core 的 raw SQL 七個多載（`FromSqlRaw`、`SqlQueryRaw`、`ExecuteSqlRaw(Async)`；實測只寫方法名不帶參數禁不到，要逐一列出；插值字串的 `FromSql`／`ExecuteSql`／`SqlQuery` 照樣能用）。
- **破壞性 migration**：
  - registry 的 `migration` 改成物件，寫明：
    - 產生指令。
    - 哪些是 migration 檔：EF Core 的快照、drizzle-kit 的 journal 不算。
    - 哪些寫法會刪改資料或要先處理舊資料，各一個正則與說明：
      - .NET：`DropTable`、`DropColumn`、`Rename*`、`AlterColumn`、`AddColumn` 必填、唯一鍵（`CreateIndex` 的 `unique: true`、`AddUniqueConstraint`）、外鍵（`AddForeignKey`）。
      - Hono：`DROP TABLE`、`DROP COLUMN`、`RENAME`、`SET DATA TYPE`、`SET NOT NULL`、`ADD COLUMN … NOT NULL`（有沒有 `DEFAULT` 分成兩種說明，第二次審查補上）、唯一鍵（`ADD CONSTRAINT … UNIQUE`、`CREATE UNIQUE INDEX`）、外鍵（`ADD CONSTRAINT … FOREIGN KEY`）。
      - 唯一鍵與外鍵只列既有的表（2026-12-19 使用者決定）：新表的唯一索引（drizzle-kit 連外鍵也是）寫在建表之後，寫法和既有的表一樣，規則看同一個檔案前面有沒有建這張表。
  - frame 加 `tools/migration-report.ts`（init 把各 stack 的宣告寫成旁邊的 `migrations.json`），根目錄 `package.json` 加 `"type": "module"`。
    - `just migration <名稱>` 產生後列出還沒 commit 的 migration。
    - `just migration-report <起點>`（預設 `HEAD`）列出起點之後新增、修改或刪除的 migration（含還沒 commit 的）；改到或刪掉已有的 migration 也列為危險。
    - 只列出、永遠不失敗。還沒有 commit 的 repo 跟空樹比（第二次審查補上）。
  - migration 資料夾列入受保護（指令產生不跳確認，手改要使用者同意）。
- **ORM 筆記**寫進兩個 core 的規範（設計文件 ③ 列的七條）；`data-plan` 的 DBML 範例照 ③ 的慣例改（時間欄位、`version`、列舉用文字）。

#### Task 4.1：.NET
- [x] 套件、snake_case、`DataConventions`（不連帶刪除、列舉存文字、`Version` 並行檢查）、`RowStamps`、`RowWrites`（`ExpectVersion`、`ExecuteStampedUpdateAsync`）、`BannedSymbols.txt`（raw SQL、`ExecuteUpdate`）與 `.editorconfig` 的放行；`AppDbContext` 受保護、不放 `DbSet`；`AppFactory` 拿掉自己的 DbContext。
- [x] 一次性探測：Features 呼叫 `ExecuteUpdateAsync` 與 raw SQL 都是 RS0030；必填關聯的 migration 沒有連帶刪除；列舉欄位是 `text`。
  - 結果：`ExecuteUpdate`、`ExecuteUpdateAsync` 與 raw SQL 的七個多載逐一寫過，都是 RS0030。產生的 migration 裡表、欄位、外鍵、索引都是 snake_case，必填關聯的外鍵沒寫 `onDelete`（NO ACTION），列舉欄位是 `text`，`version` 是並行檢查的欄位。

#### Task 4.2：Hono
- [x] `casing`、`rows.ts`、`updateVersioned`、`VersionConflict` 與 `onError` 的 409；lint：`pgEnum`、交易裡用 `db`、SQL 裡的交易指令。
- [x] 一次性探測：lint 每條都紅。「新增、更新漏了時間在執行時失敗」不做：時間改成自動填（見上面的決定）。
  - 結果：`pgEnum`、交易的 callback（箭頭函式與 `function` 各一）裡用 `db`、`sql` 裡的 BEGIN／COMMIT 等五種寫法，lint 8 個錯誤。
  - 實作時補上：upsert（`onConflictDoUpdate`）裡自動加的 `version + 1` 欄位名不明確，PostgreSQL 拒絕（`column reference "version" is ambiguous`），改成帶表名的欄位；探測：upsert 之後版本 2。

#### Task 4.3：基線
- [x] `data-conventions.feature` 與 `row-stamps.feature`，兩個 core 的步驟。
- [x] 一次性探測：加一張缺 `created_at`、時間不帶時區、`version` 有預設值、外鍵沒索引的表，各自紅。
  - 結果：兩個 core 都是 4 個 scenario 紅，訊息指出表與欄位（.NET 用手寫 SQL 的 migration，Hono 用 drizzle-kit 產生的）。複合外鍵有以它開頭的索引時不紅，只有沒索引的那個紅。
- [x] 突變：攔截器／`updated()` 不加版本、時間改讀系統時鐘、`updateVersioned` 不比版本，基線紅。
  - 結果：.NET 9 個突變都紅：新增不填版本、更新不加版本、更新不動 `updated_at`、`ExpectVersion` 不收用戶帶來的版本、多筆更新不動版本或時間、`Version` 不是並行檢查的欄位、Program.cs 拿掉攔截器或 snake_case。Hono 8 個都紅：新增的版本不是 1、更新不加版本、更新不動時間、時間讀系統時鐘、`updateVersioned` 不比版本或讓 body 的版本蓋過、`onError` 不回 409、client 不設 snake_case。「更新時改了 `CreatedAt` 不擋」的突變照綠，當時拿掉那道檢查；審查又找到會改到它的寫法（Task 4.6）。

#### Task 4.4：破壞性 migration
- [x] registry、`tools/migration-report.ts`、init、just 指令、受保護的 migration 資料夾；`scripts/` 加報告的單元測試。
  - 單元測試 4 個：兩個 core 各自的危險寫法（.NET 的 `Down` 不算）、只算 migration 檔（EF Core 的快照、drizzle-kit 的 journal 不算）、報告列出每個 migration，改到或刪掉已有的另列為危險。
- [x] 一次性探測：兩個 core 各產生一個刪欄位＋既有表加必填欄位的 migration，`just migration` 列出；改一個已 commit 的 migration，`just migration-report <起點>` 列為危險。
  - 結果：EF Core 產生的兩個 migration（刪表、改名、改型別；刪欄位＋加必填欄位）原文放進單元測試，都列出，`Down` 不列。Hono 的專案裡，drizzle-kit 產生的刪表、刪欄位、改型別、選填改必填、既有表加必填欄位五條都列出；改掉與刪掉已 commit 的 migration 列為危險；起點不存在時印出 git 的錯誤、exit 1。

#### Task 4.5：規範與文件
- [x] `dotnet-api.md`、`csharp.md`、`hono-api.md`、`security.md` §6、techstack、DBML 範例、`adding-a-stack.md`（`migration` 的宣告）。
  - techstack 的慣例（時間欄位、`version` 只給有 PUT 的表）本來就寫好了，不用改。
- [x] 設計文件 ③ 的條文對齊（raw SQL、`ExecuteUpdate` 改 build 擋），並記下進度。

#### Task 4.6：收尾
- [x] real-run 全綠 → subagent 審查 → 修完 commit → push
  - 第一次 real-run 全綠（.NET 2 分鐘：架構測試 7、scenario 23、web 2；Hono 4 分鐘：scenario 23、web 2）。
  - 第一次審查在額度用完時中斷；從它留下的紀錄取出已經探測過的問題，修正都先確認會紅：
    - Hono 的 `updateVersioned` 只認名叫 `id` 的主鍵：DBML 範例的主鍵叫 `product_id`，型別檢查就錯（TS2379）。改成找表的單欄主鍵；基線的 probe 表主鍵改叫 `probe_id`，突變「只認 `id`」紅（3 個 scenario）。
    - Hono lint：交易裡 `save({ db: tx })` 被當成用了 `db`。屬性名稱不算；`db.x`、`deps.db.x`、`save({ db })` 照擋（探測：3 個錯誤都在，`{ db: tx }` 不紅）。
    - Hono：表裡手寫 `createdAt: timestamp(…).$defaultFn(() => new Date())`，lint 與基線都綠，時間卻讀系統時鐘。schema 檔裡寫 `createdAt`／`updatedAt`／`version`（含 snake_case 與字串鍵）由 lint 擋，要用 `...timestamps`／`...versioned`（探測：4 種寫法都紅，`...timestamps` 不紅）。
    - .NET：`db.Update(new Entity { … })`（請求整筆蓋上去）加 `ExpectVersion`，`created_at` 被寫成 0001-01-01。`RowStamps` 加回更新時改到 `CreatedAt` 就丟錯並說明寫法（探測：detached 的 `Update` 與 `SetValues(new …)` 都被擋、資料不動；拿掉檢查兩個都紅）。
    - .NET 規範：`csharp.md` 寫「主鍵查詢用 `FindAsync`」，預設 NoTracking 下讀到的不追蹤、改了不會存（探測：Detached、存了 0 筆）。改成 `FirstOrDefaultAsync`。
    - 兩個 core：只改到子列（父層自己的欄位沒變）時，.NET 不更新父層，第二個帶同一版本的用戶照樣存進去，蓋掉第一個的修改。`ExpectVersion` 把 `Version` 標成要更新（探測：兩個用戶各改同一筆子列，第二個 409、子列是第一個的值；拿掉那行，第二個存進去）。Hono 的 `updateVersioned` 本來就一定更新。基線加一個 scenario：沒改到自己的欄位，版本照樣加一（.NET 拿掉那行就紅）。規範寫明只改子列時一樣對父層呼叫。
    - 報告：專案放在另一個 git repo 裡時，`git diff` 的路徑從外層 repo 算起，對不上 `migrations.json`，改過的 migration 沒列出。加 `--relative`（探測：沒加時只列出新增的那個）。
    - Hono：一次新增讀兩次時鐘，`created_at` 與 `updated_at` 可能差 1 ms。改成同一個 statement 只讀一次（探測：時鐘每讀一次走 1 ms，修前兩筆共讀 4 次，修後兩筆四個時間一樣，下一個 statement 才往前走）。
    - 接受不修：一個名稱不是 `CreatedAt` 的屬性對到 `created_at` 欄位時不會被填（命名照規範就不會發生）；必填關聯的子列還被追蹤時刪父層，EF Core 先丟例外（500），不是資料庫擋下的 409。
  - 第二次審查「修完就能 commit」：照規範寫時沒有程式 bug，對照 §G ③ 沒有少做或多做。修正都先確認會紅：
    - .NET：`AppDbContext` 的慣例接線沒有測試守著：probe 自己呼叫 `DataConventions`，拿掉 `AppDbContext` 的 `ConfigureConventions` 與 `Finish`，31 個全綠。probe 的表改放進 `AppDbContext` 自己的 model（`RowProbeModel`：`ReplaceService<IModelCustomizer>`，表 `ExcludeFromMigrations`），加一個列舉欄位。突變：拿掉 `Finish`，409 的 scenario 紅；拿掉 `ConfigureConventions`，5 個 scenario 紅。
    - .NET：沒經過 `ExpectVersion` 的更新，版本檢查悄悄失效（探測：漏呼叫照存；`row.Version = 請求的版本` 帶舊版本也照存，蓋掉別人的修改）；已追蹤的資料再 `db.Update`，`CreatedAt` 的檢查擋成 500，訊息也指錯方向。改成 `ExpectVersion` 設好要檢查與要寫的版本，攔截器遇到沒設好的就丟錯並指向它；值沒變、不是預設值的 `CreatedAt` 不寫。探測 6 種寫法（漏呼叫、直接設版本、已追蹤再 `db.Update`、app 自己的修改、請求整筆蓋上去、請求帶著自己的 `CreatedAt`）：修前 3 種不對，修後都對；這幾行各拿掉一行，對應的探測或基線都紅。
    - Hono：`updateVersioned` 把 body 裡的主鍵、`createdAt`、`updatedAt` 都寫進去（探測：SQL 有 `set "product_id" …, "created_at" …, "updated_at"`，值是 body 的 1999 年）。改成這三欄不寫，`updatedAt` 由時鐘填；基線的 PUT 改送回整筆，檢查時也比對主鍵：三欄各拿掉一個，各 3 個 scenario 紅。
    - Hono lint：換個 key、寫欄位名稱（`addedOn: timestamp('created_at')`）就繞過，schema 檔也能讀系統時鐘；`jsonb().default({ version: 1 })` 反而被擋。改成只看值是呼叫的屬性、另擋這三個欄位名稱，schema 檔加上時鐘的禁令；交易的 callback 用名稱傳進去也擋。探測：7 種繞過都紅，json 預設值、索引、帶選項的交易不紅。
    - 資料慣例的檢查只查 `public`：別的 schema 的表、`timestamp[]` 都漏掉，view 的欄位反而誤報。改成查所有 schema（資料庫自己的與 `_probe` 結尾的除外）、只查資料表、陣列也算。探測（PostgreSQL 17.12、同一組表）：舊查詢只列出 view 的 2 個誤報；新查詢列出別的 schema 那張表的 6 個問題與 `remind_at`，view、probe、兩個 migration 歷史表都不列。
    - 報告：還沒有 commit 的 repo，`just migration` 印出 `bad revision 'HEAD'` 並 exit 1，改成跟空樹比（探測：未追蹤、已 stage 都列出）。drizzle-kit 寫的 `ADD COLUMN … DEFAULT 0 NOT NULL` 其實替舊資料補 0，訊息分成有沒有 `DEFAULT` 兩種（單元測試先紅）。
    - 規範：`hono-api.md` 補 DBML `[delete: cascade]` 的 Drizzle 寫法；`keyOf` 遇到 `primaryKey({ columns: [...] })` 的訊息改成指出要用 `.primaryKey()`。
    - 接受不修：Hono 一個 statement 只讀一次時鐘、.NET 的 `CreatedAt`、沒追蹤與版本的檢查，都只靠一次性探測：基線兩個 core 共用，這些是各自的防呆。拿掉 `DataConventions.Apply` 裡不連帶刪除的那行，測試仍綠（實測；probe 的外鍵由 SQL 建）：它只在之後產生的 migration 看得到。
    - 使用者決定（2026-12-19，A）：既有的表加唯一鍵或外鍵也列為危險（開發資料庫裡有重複或對不到的資料時，套用失敗、`just dev` 起不來）。兩個 core 各加兩條規則，同一個 migration 建的表還沒有資料，它的鍵不列。
      - 兩個工具實際產生的 migration 做成單元測試，先紅再綠：新表帶外鍵、唯一索引與唯一限制；既有的表加唯一索引、唯一限制、外鍵；別的 schema 的表；互相參照的兩張新表（EF Core 對其中一張也用 `AddForeignKey`，只看寫法分不出新舊）。drizzle-kit 把新表的唯一限制（單欄、多欄）都寫在建表裡，`ADD CONSTRAINT … UNIQUE` 只會是既有的表。
      - 規則的每一段各拿掉一次（12 個突變），測試都紅。兩個實際專案裡的報告：第一個 migration（全是新表）不列，第二個列出唯一鍵與外鍵。
      - 加上之後 real-run 全綠（.NET 4 分鐘：架構測試 7、scenario 24、web 2；Hono 3 分鐘：scenario 24、web 2）；新專案的 `tools/migrations.json` 有這兩條。
  - 修完後 real-run 全綠（.NET 3 分鐘：架構測試 7、scenario 24、web 2；Hono 2 分鐘：scenario 24、web 2）。

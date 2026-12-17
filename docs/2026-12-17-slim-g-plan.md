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
- 每段的閘門：靜態（`node --test "scripts/*.test.ts" "skills/gherkin-and-dsl/scripts/*.test.ts"`、`node scripts/check-skills.ts`、`node scripts/check-registry.ts`）＋ `node scripts/real-run.ts` 全綠 → subagent 審查 → commit 到本機 `main`；push 要使用者另外同意。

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

# 回饋

實際跑過（real-run、試跑、審查）發現的問題與證據。每項寫：現象、在哪、怎麼發現的、影響。決定要修就排進 `plan.md`（用編號指過來），修完刪掉；決定不修的移到「決定不修」並寫原因，之後審查不必再提。

## 待處理

### F1 契約參數用 `content` 寫，.NET 的 endpoint 每個請求都回 500

- 現象：參數用 `content` 而不是 `schema` 寫時，契約 lint 照過；.NET 的 `Contract.ParametersOf` 讀不到 `schema` 就丟例外，那個 endpoint 每個請求都回 500，架構測試也以例外失敗，看不出原因。
- 在哪：`stacks/core/dotnet/skeleton/Api/Infrastructure/Http/Contract.cs`（`ContractParameters.cs` 與 `Tests/Architecture/EndpointContractTests.cs` 都經過它）。
- 怎麼發現的：驗證契約慣例的固定探測時。
- 影響：/build 寫出這種參數時，那個 endpoint 全壞，錯誤訊息不會指出原因。
- 修法：待使用者選（`plan.md` 模板收尾第 1 項）。

### F2 `rule/integer-format` 對沒寫 `type` 的 schema 誤報；可為 null 的引用沒有寫法

- 現象：規則的 `where` 少了 `defined: true`，沒寫 `type` 的 schema（`{}`、只寫 `enum`、`nullable` 加 `allOf` 的引用）都報「整數要寫 format」，訊息誤導。`techstack.md` 的慣例也沒寫可為 null 的引用怎麼寫：照 Redocly 的要求補上 `type` 之後，物件的引用能過，列舉的引用（`type: string`）被文字長度的規則擋。
- 在哪：`stacks/shared/contract/skeleton/redocly.yaml`；`techstack.md` 範本的契約慣例。
- 怎麼發現的：同 F1。
- 影響：api-plan 寫可為 null 的引用（尤其是列舉）時，會卡在誤導的 lint 訊息。
- 修法：待使用者選（`plan.md` 模板收尾第 1 項）。

### F3 .NET 把列舉存成 C# 名稱，不是契約的值

- 現象：.NET 的 `DataConventions` 把列舉存成 C# 名稱（`Active`），DBML 與 Hono 都存契約的值（`active`）。照 DBML 在 migration 補值的資料，`Where(status == Active)` 查不到。
- 在哪：`stacks/core/dotnet/skeleton/Api/Infrastructure/Data/DataConventions.cs`。
- 怎麼發現的：契約慣例那一段的審查；使用者選擇另外做。
- 影響：.NET core 的資料與 DBML 對不上。
- 修法：改存 `ContractEnums` 的字串；只在資料庫用的列舉，值照 DBML 寫。單獨改、單獨審（`plan.md` 模板收尾第 2 項）。

### F4 改過的需求可能沒做出來，測試照樣全綠

- 現象：`/build` 看到一步的產出還在、也和 `truth-delta.md` 一致就跳過；改規格（`revise`）時規定不動那個檔，改過的需求會被當成已經做完。
- 在哪：`skills/build/SKILL.md:25`、`:35`；`skills/write-spec/SKILL.md:23`。定案改用的 `git diff <base> -- specs/truth`（`decisions.md`「skill」）有同樣的洞：改的是 `specs/plans/`，那個 diff 看不到。
- 怎麼發現的：2026-12-26 逐檔讀 `skills/`；沒有實際跑一輪確認。
- 影響：使用者審過的新需求沒做，`just check` 仍然全綠。
- 修法：續跑時也看這一輪的規格和驗收 Gherkin 有沒有改過（`plan.md` 重構 `skills/`）。

### F5 使用者審的 Gherkin 和實際執行的不是同一份，中間只有寫的那個 AI 自己核對

- 現象：使用者審驗收 Gherkin，測試跑的是 AI 從它拆出來的介面 Gherkin。稽核腳本只查每個句型對不對得到 DSL，不查驗收的規則有沒有漏拆；「每條驗收規則至少由一個介面承接」只由寫的那個 AI 自己檢查。
- 在哪：`skills/dsl-refine/SKILL.md` Phase 2 第 2 步、Phase 3 第 3 步。
- 怎麼發現的：同 F4。
- 影響：漏拆的規則沒有測試，全綠也看不出來。
- 修法：另開的 Claude 審測試時，一起對照驗收 Gherkin（`plan.md` 重構 `skills/`）。

### F6 API 契約範本過不了專案自己的契約 lint

- 現象：照範本填一個最小的功能，lint 報 7 個錯：物件缺 `additionalProperties: false`（2 個）、字串缺 `maxLength` 與 `minLength`（各 2 個）、缺 `security`（1 個）。
- 在哪：`skills/api-plan/templates/groups/api-group.yaml`、`skills/api-plan/templates/components/schemas.yaml`。
- 怎麼發現的：2026-12-26 在骨架的契約上實際跑 `redocly lint`（2.94.0）。
- 影響：AI 照範本寫，第一次檢查一定不過，要回頭改。
- 修法：範本補齊這些欄位（`plan.md` 重構 `skills/`）。

### F7 用 git diff 算規格改了什麼，會漏掉新增的檔案，起點也可能不對

- 現象：`git diff <base> -- specs/truth` 不列還沒 `git add` 的新檔。一輪做完由誰 commit 也沒定，現在是 implement 問使用者要不要；上一輪沒 commit，下一輪的 diff 就混進上一輪的改動。
- 在哪：`decisions.md`「skill」；`skills/implement/SKILL.md:20`、`:60`。
- 怎麼發現的：同 F4。
- 影響：收尾的報告和續跑的判斷會漏掉新的規格檔，或多算上一輪的。
- 修法：先 `git add -N specs/truth` 再算；由誰 commit 在設計 `build` 時定（`plan.md` 重構 `skills/`）。

### F8 有些地方 AI 只能猜

- 現象與在哪：
  - `implement` 的「Phase 3」有兩個意思：它自己的第 3 個 Phase（`skills/implement/SKILL.md:36`、`:59`），和 `tasks.md` 的 Phase 3（`skills/tasks/templates/tasks.md:69`）。
  - `implement` 與 `bdd` 的規則用到 `Dependencies`、`Extra Read`、`NFR 重構`、`US#`、`slice`、`requested step`（例如 `skills/implement/rules/task-selection-and-continuous-run.md:3`、`skills/bdd/SKILL.md:15`），`tasks` 的規則和範本都沒有這些名詞。
  - 10 處引用 `_shared/`，4 處照字面找不到檔案：3 處沒寫 `${CLAUDE_PLUGIN_ROOT}`（`skills/spec-by-example/SKILL.md:24`、`skills/spec-by-example/rules/gap-marking-and-clarify-escalation.md:11`、`skills/write-spec/SKILL.md:28`）；1 處寫在規則檔裡，那裡不會代入這個變數（`skills/implement/rules/tech-reference-loading-and-minimal-context.md:7`）。
  - 規定 feature 檔名用繁體中文（`skills/gherkin-and-dsl/STANDARDS.md:21`），範例全是英文。
  - 規定介面的一個 Example 只有一個 `When`（`skills/dsl-refine/rules/interface-gherkin-atomic-single-act.md:6`），web 結帳的範例卻有兩個（`skills/gherkin-and-dsl/examples/ecommerce/features/web/checkout/order-summary-and-free-shipping-display.feature:5`）。
  - 沒有人用的：`skills/clarify/templates/clarify-log.md`、`bdd` 的 `red` 入口。
- 怎麼發現的：同 F4。
- 影響：同一個需求每次跑的做法可能不一樣。
- 修法：`plan.md` 重構 `skills/`。

### F9 `hooks/` 刪掉後，契約改了沒有東西會馬上檢查和重產程式

- 現象：原本改到契約時，hook 會跑 `just lint-contracts` 與 `just generate`。檔案在 `e7a3635` 刪掉了，下面這些地方還寫著靠它。
- 在哪：`CLAUDE.md`「程式在哪」；`decisions.md` 原則 4、驗證關卡第 1 條、「工具鏈」、「stack 與版本」；`plan.md`「待決定」第 7 項；`docs/adding-a-stack.md`；`stacks/core/hono/rules/hono-api.md:101`；`stacks/shared/project/skeleton/justfile:8`；`stacks/shared/contract/module.ts:11`。
- 怎麼發現的：2026-12-26 審查。
- 影響：`/build` 途中 TypeScript 的各端讀到舊的契約程式，要到 `just check` 才會重產。
- 修法：寫契約的 skill 自己跑這兩個指令，不放回 hook，上面的說法一起改（`plan.md` 重構 `skills/`）。使用者還沒說刪除是不是故意的。

## 決定不修

- web：用動態 `import()` 引用契約套件，lint 擋不到；但這樣拿到的 client 沒有位址，呼叫不會成功。
- web：`next build` 會清掉 `.next/e2e`，只在測試進行中同時 build 才有影響。
- 資料存取：名稱不是 `CreatedAt` 的屬性對到 `created_at` 欄位時不會被填；命名照規範就不會發生。
- 資料存取：必填關聯的子列還被追蹤時刪父層，EF Core 先丟例外（500），不是資料庫擋下的 409。
- 資料存取：Hono 一個 statement 只讀一次時鐘、.NET 的 `CreatedAt`、沒追蹤與版本的檢查，都只靠一次性探測：基線是兩個 core 共用的，這些是各自的防呆。
- 資料存取：拿掉 `DataConventions.Apply` 裡不連帶刪除的那行，測試仍綠（探測的外鍵由 SQL 建）；它只在之後產生的 migration 看得到，模板在那行留了一行原因。
- migration 報告：風險樣式比對的是 EF Core 與 drizzle-kit 現在產出的寫法，升級後寫法若變了，報告會悄悄少列、沒有檢查會紅。它只是第二道提醒，第一道是動手前給使用者確認資料變更（使用者同意不修）。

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
- 影響：`design-api` 寫可為 null 的引用（尤其是列舉）時，會卡在誤導的 lint 訊息。
- 修法：待使用者選（`plan.md` 模板收尾第 1 項）。

### F3 .NET 把列舉存成 C# 名稱，不是契約的值

- 現象：.NET 的 `DataConventions` 把列舉存成 C# 名稱（`Active`），DBML 與 Hono 都存契約的值（`active`）。照 DBML 在 migration 補值的資料，`Where(status == Active)` 查不到。
- 在哪：`stacks/core/dotnet/skeleton/Api/Infrastructure/Data/DataConventions.cs`。
- 怎麼發現的：契約慣例那一段的審查；使用者選擇另外做。
- 影響：.NET core 的資料與 DBML 對不上。
- 修法：改存 `ContractEnums` 的字串；只在資料庫用的列舉，值照 DBML 寫。單獨改、單獨審（`plan.md` 模板收尾第 2 項）。

### F5 web 的測試準備超過 100 筆資料時，會被 core 的限流擋下

- 現象：web 的測試從 API 準備資料，和畫面共用 core 整台每秒 100 個請求的上限；連續新增超過 100 筆會拿到 429。
- 在哪：`stacks/shared/project/skeleton/justfile` 的 `core-for-tests`（起測試用 core 的環境變數）。
- 怎麼發現的：手工做 `/build` 的例子，驗「清單超過一頁也全部顯示」要 101 筆。
- 影響：AI 要在測試工具裡自己寫「被擋就等一秒再試」，每個專案都要寫一次；沒寫的話測試時過時不過。
- 修法：重新設計 `stacks/` 時，把測試用 core 的上限調高。

### F6 模板鎖定的契約產生工具帶進 7 個已知漏洞

- 現象：新專案跑 `just audit` 就列出 7 個（1 個 critical、5 個 high、1 個 moderate），全部來自 `@hey-api/openapi-ts` 0.99.0 的 `cross-spawn`、`js-yaml`、`semver`。
- 在哪：`packages/contracts` 的開發工具，只在開發時把契約變成程式，成品執行時用不到。
- 怎麼發現的：手工做 `/build` 的例子，跑到完成報告（2026-12-27）。
- 影響：`/build` 每次的完成報告都會列出來。
- 修法：下次用 `upgrade-stacks`（`plan.md` 的 H）時更新。

### F7 對話壓縮後，讀過的規定不見了，叫 AI 重讀的那句話靠不住

- 現象：對話太長時 Claude Code 會壓縮成摘要，再放回 `SKILL.md`（每個 skill 只放回前 5,000 token），[LOAD] 讀過的規定檔不會放回來。`SKILL.md` 開頭有一句叫 AI 重讀，AI 有時不照做。
- 在哪：`skills/` 除了 `init` 的每個 `SKILL.md`；`skill-form-sop/` 的範本和檢查腳本要求每個 skill 都寫這句。
- 怎麼發現的：使用者問這句是不是必要的，查對話紀錄（2026-12-27）。重構 skill 的那個對話每次到約 37 萬 token 就壓縮，共 18 次，至少 4 次沒先重讀就改了 skill。
- 影響：在主對話執行的 4 個（`build`、`specify`、`write-acceptance-gherkin`、`draw-prototype`）可能忘了規定繼續做，但還沒發生過：新版 `/specify` 最長 8 萬 token，`/build` 最長 12 萬。分出去執行的 6 個每次都是新對話，試跑中沒有壓縮過，用不到這句。
- 修法：還沒決定（`plan.md` 待決定第 17 項）。查過的做法：
  - 整句拿掉，對話太長就開新對話說「接著做」：試跑驗證過，`/build` 會重讀規定並接上進度。真的被壓縮時就沒有提醒。
  - plugin 加一個壓縮後自動執行的 hook（`SessionStart`，matcher 用 `compact`），把讀過的規定印回對話：不靠 AI 記得，但多一支腳本要維護，還沒實測。輸出上限是 10,000 字元，`build` 的規定共 7,380，`specify` 加上它叫的兩個共 8,416。`skill-form-sop` 不在 plugin 裡，要另外處理。
  - 規定寫回 `SKILL.md`：共用的規定要抄好幾份，而且 `build` 合起來約 9,900 token，超過會放回來的 5,000。

### F8 web 的測試很慢，占掉一輪大半的時間

- 現象：還沒做的每一題都要等到逾時，而且一次只跑一題：36 題全紅要 4 分鐘，38 題全綠也要 2 分鐘。自動試跑一輪 110 分鐘，網頁占 76 分，其中 60 分在等指令；後端同樣的功能只要 17 分。
- 在哪：`stacks/web/nextjs/skeleton/playwright.config.ts`（`workers: 1`）。
- 怎麼發現的：在 `C:\specforge-sandbox` 的複本裡自動跑完一輪 `/build`（2026-12-27）。
- 影響：每一輪都慢。
- 修法：重新設計 `stacks/` 時一起看。

### F9 .NET 由契約產生的長度檢查，把一個表情符號算成 2 個字

- 現象：契約的 `maxLength`、資料庫的 `varchar` 和網頁都把一個表情符號算 1 個字，.NET 產生的 `StringLength` 算 2 個。上限 100 字時，60 個表情符號網頁會放行、後端會拒絕。
- 在哪：`stacks/core/dotnet/skeleton/Api/Program.cs` 的 `AddValidation()`，檢查的是 NSwag 產生的 DTO。
- 怎麼發現的：同 F8。
- 影響：AI 為了兩端一致，在那個 endpoint 關掉自動驗證自己寫一份，每個有長度上限的欄位都可能再來一次。
- 修法：重新設計 `stacks/` 時一起看。

### F10 `design-api` 沒有讀範本，寫出來的格式也對

- 現象：自動試跑時它跳過 `templates/group.yaml` 和 `templates/schemas.yaml`，照 `techstack.md` 的設計慣例寫，格式和範本一樣，契約 lint 也過。
- 影響：可能多了兩份用不到的範本要維護。
- 修法：E 時再看一次，又沒讀也做對了就刪。

## 決定不修

- web：用動態 `import()` 引用契約套件，lint 擋不到；但這樣拿到的 client 沒有位址，呼叫不會成功。
- web：`next build` 會清掉 `.next/e2e`，只在測試進行中同時 build 才有影響。
- 資料存取：名稱不是 `CreatedAt` 的屬性對到 `created_at` 欄位時不會被填；命名照規範就不會發生。
- 資料存取：必填關聯的子列還被追蹤時刪父層，EF Core 先丟例外（500），不是資料庫擋下的 409。
- 資料存取：Hono 一個 statement 只讀一次時鐘、.NET 的 `CreatedAt`、沒追蹤與版本的檢查，都只靠一次性探測：基線是兩個 core 共用的，這些是各自的防呆。
- 資料存取：拿掉 `DataConventions.Apply` 裡不連帶刪除的那行，測試仍綠（探測的外鍵由 SQL 建）；它只在之後產生的 migration 看得到，模板在那行留了一行原因。
- migration 報告：風險樣式比對的是 EF Core 與 drizzle-kit 現在產出的寫法，升級後寫法若變了，報告會悄悄少列、沒有檢查會紅。它只是第二道提醒，第一道是動手前給使用者確認資料變更（使用者同意不修）。

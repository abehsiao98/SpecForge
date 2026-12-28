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

### F6 模板鎖定的開發工具帶進 7 到 8 個已知漏洞

- 現象：新專案跑 `just audit` 就列出 7 個（1 個 critical、5 個 high、1 個 moderate），全部來自 `@hey-api/openapi-ts` 0.99.0 的 `cross-spawn`、`js-yaml`、`semver`；core 用 Hono 的再多 1 個 moderate，來自 `drizzle-kit` 的 `esbuild`。
- 在哪：`packages/contracts` 和 Hono core 的開發工具，只在開發時把契約變成程式、產生 migration，成品執行時用不到。
- 怎麼發現的：手工做 `/build` 的例子，跑到完成報告（2026-12-27）；Hono 的是實機驗證建出來的專案（2026-12-28）。
- 影響：`/build` 每次的完成報告都會列出來。
- 修法：下次用 `upgrade-stacks`（`plan.md` 的 H）時處理。兩個工具寫死的都已經是最新版（2026-12-28 查），光更新修不掉，要再查能不能指定它們帶進來的套件用修好的版本。

### F8 web 的測試每跑一次都要從頭啟動，一次只跑一題

- 現象：試跑（E）一輪 158 分鐘，網頁占 99 分。整套 45 題跑一次要 2 到 3 分鐘，最後 20 分鐘跑了 5 次。在雲端拆開量：每跑一次先花 7 到 9 秒啟動（測試資料庫 3 秒、core 1 到 3 秒、web 2 秒），只開一頁的題目過一題 0.6 秒，還沒做的一題要等滿上限，上限 5 秒就是 5.7 秒。
- 在哪：`stacks/web/nextjs/skeleton/playwright.config.ts`（`webServer`、`workers: 1`）。
- 怎麼發現的：在 `C:\specforge-sandbox` 的複本裡自動跑完一輪 `/build`（2026-12-27），和試跑（E）的對話紀錄；拆開量用的是新建的 Hono 和 .NET 專案（2026-12-28）。
- 影響：每一輪都慢；後端同樣的功能只要 28 分。
- 修法：重新設計 `stacks/` 時一起看。

### F9 .NET 由契約產生的長度檢查，把一個表情符號算成 2 個字

- 現象：契約的 `maxLength`、資料庫的 `varchar` 和網頁都把一個表情符號算 1 個字，.NET 產生的 `StringLength` 算 2 個。上限 100 字時，60 個表情符號網頁會放行、後端會拒絕。
- 在哪：`stacks/core/dotnet/skeleton/Api/Program.cs` 的 `AddValidation()`，檢查的是 NSwag 產生的 DTO。
- 怎麼發現的：同 F8。
- 影響：每個有長度上限的欄位都可能再來一次。跑過的三次，AI 兩次在那個 endpoint 關掉自動驗證、自己寫一份，一次停下來問能不能改受保護的 `Api.csproj`。試跑（E）關掉還有一個原因：自動驗證回的是英文，給不了規格寫的字。關掉之後，同一個請求以後新增的欄位不會自動檢查。
- 修法：重新設計 `stacks/` 時一起看。

### F12 .NET 兩個人同一瞬間改同一筆時，只能回固定的字

- 現象：規格寫明要看到「這筆待辦剛被別人改過」。平常由程式先比對版本，回的是規格的字；真的同一瞬間才由資料庫擋下，回的是模板固定的字。
- 在哪：`stacks/core/dotnet/skeleton/Api/Infrastructure/ErrorHandling/AppExceptionHandler.cs` 的 `DbUpdateConcurrencyException`，屬於受保護的檔案。
- 怎麼發現的：在沙盒的複本裡跑 `/build` 的前半段（2026-12-27）。
- 影響：很少發生，但 AI 會為了它停下來問能不能改受保護的檔案。
- 修法：重新設計 `stacks/` 時一起看。

### F20 網頁只跑一個 feature 的指令，會多跑別的 feature

- 現象：「聚焦執行」用標題篩選，別的 feature 的題目裡有同樣的字也會跑：`--grep "新增待辦"` 要跑 9 題，實際跑了 15 題，多的 6 題都還沒做，只能等到逾時。用檔名篩選（`playwright test todo-creation`）就只跑那一個。AI 自己發現而改用檔名，但下一次叫的 skill 又照規範用標題。
- 在哪：`stacks/web/nextjs/rules/nextjs-web.md` 的「聚焦執行」。
- 怎麼發現的：試跑（E）的對話紀錄。
- 影響：每個 feature 都多等一段，也可能把別的 feature 的紅題當成這次要做的。
- 修法：重新設計 `stacks/` 時改成用檔名篩選。

### F21 裝模板已經寫死版本的套件，還要使用者按同意

- 現象：第一次做畫面時裝 Tailwind、TanStack Query 和 shadcn，停在權限詢問 2 次，等了 5 分鐘和 2 分鐘；真的在裝只花 1 分鐘。
- 在哪：`stacks/shared/project/module.ts`（`pnpm* add *`）和 `stacks/web/nextjs/stack.ts`（`pnpm *shadcn*`）的詢問規則。
- 怎麼發現的：試跑（E）的對話紀錄：兩個指令都符合詢問規則，送出 5 分鐘和 2 分鐘後，檔案才開始有變化。
- 影響：使用者以為不會再停就離開的話，整輪停在那裡。
- 修法：重新設計 `stacks/` 時一起看，例如每個網頁都會用到的直接裝在模板裡。

### F22 .NET 不擋契約沒有的欄位，標題帶 NUL 字元時回 500

- 現象：契約的每個物件都寫 `additionalProperties: false`，但多送一個 `color` 仍然回 201，那個欄位被悄悄丟掉。標題帶 `\u0000` 時回 500，不是 400。
- 在哪：`stacks/core/dotnet/skeleton/Api/Infrastructure/Http/ContractJson.cs` 沒有設定要拒絕多的欄位。Hono 還沒查。
- 怎麼發現的：直接對成品的複本送請求（2026-12-28）。
- 影響：呼叫的人打錯欄位名稱不會知道。NUL 從網頁打不出來，直接呼叫 API 才碰得到。
- 修法：重新設計 `stacks/` 時一起看。

### F23 使用者在 `/build` 裡提新需求時，新的一輪可能沒審就結束

- 現象：`/build` 把使用者說的新需求交給 `/specify`。`/specify` 寫著「別的 skill 叫的，而且附上的每一件使用者都選過了」就不再審，使用者自己說的需求也可能被當成選過了，整輪沒有問「可以了，還是要改哪裡」。
- 在哪：`skills/specify/SKILL.md`「交給使用者審」第 5 步。
- 怎麼發現的：審查雲端分支合併進來的 11 個 commit（2026-12-28），讀規則看出來的，沒有實際跑過。
- 影響：少了一個審查點，`/build` 也分不出那一輪審好了沒。
- 修法：不再審的條件加上「這一輪以前審過」。

### F24 剛審過的規則，`/build` 又問一次

- 現象：做到一半使用者改了驗收 Gherkin，`tasks.ts` 會在「確認結構變更」底下寫「驗收改了 …」；規定把那一行底下的每一件都當成要確認的，資料表和 API 都沒變也會停下來問。
- 在哪：`skills/build/rules/structure-change.md`「要確認的」最後一條。
- 怎麼發現的：同 F23。那一行會寫什麼，用臨時專案重現過；停下來問是讀規則看出來的。
- 影響：使用者剛同意過的又要回答一次。
- 修法：改成停 2 次時一起改，只確認結構變更和這次問完定下來的規則。

### F25 專案放在別的 git repo 的子資料夾時，做完的規則被說成新加的

- 現象：`tasks.ts` 從 git 讀舊的 Gherkin 時，路徑要從 repo 最上層算起，它卻用專案裡的路徑，讀不到就當成空的：沒改的規則寫成「加上」，刪掉的規則不會提。開工時也看不出雛形改了哪些畫面。
- 在哪：`skills/build/scripts/tasks.ts` 的 `textAt` 和 `begin`。
- 怎麼發現的：同 F23，用臨時專案重現過。
- 影響：被叫的 skill 會重做做完的事，也不會刪掉不要的程式。專案在 repo 最上層就沒事。
- 修法：路徑一律從專案算起。

### F26 更新技術驗證到一半中斷，再開時可能不會接著驗證

- 現象：每一項改完就標「改好了」，驗證和推上去沒有另外記。驗證要跑很久，中途斷掉再開時每一項都是改好了，可能被當成沒有要接著做的，最後連決定的紀錄也刪掉。
- 在哪：`.claude/skills/upgrade-stacks/SKILL.md`「判斷要做什麼」第 3 步、`rules/change.md`「做到哪裡」。
- 怎麼發現的：同 F23，讀規則看出來的，沒有實際跑過。
- 影響：改了但沒驗過的版本留在電腦裡，沒有人知道。
- 修法：決定的紀錄還在就當作還沒做完，推上去才刪。

### F27 查新版的程式是自己寫的，現成的指令就做得到

- 現象：原本在建好的專案裡跑現成的指令，只看得到根目錄：npm 的 15 個新版找到 1 個，.NET 的 7 個都沒找到，也沒說查不到。後來改成自己問 npm、NuGet 和 Docker Hub，全部找得到，但從 118 行變 210 行要自己維護；npm 標 `deprecated: false` 的版本還會被當成停用而漏掉，今天寫死的套件剛好沒碰到。
- 在哪：`.claude/skills/upgrade-stacks/scripts/upgrade-inventory.ts`。
- 怎麼發現的：同 F23。把 `stacks/` 寫死的套件全寫進臨時專案實測（2026-12-28）：`pnpm install --lockfile-only` 加 `pnpm outdated` 14 秒，npm 的 15 個全找到；`dotnet restore` 加 `dotnet list package --outdated` 第一次 56 秒，找到 6 個，只少 `dotnet-ef`。
- 影響：違反「能用現成工具就不自己寫」。
- 修法：改用現成的指令，Docker 映像和 `dotnet-ef` 另外查。

### F28 專案直接建在磁碟根目錄時，`init` 重跑清不掉上次的檔案

- 現象：`P:\` 這種位置已經以分隔符號結尾，程式再加一個就比對不到任何檔案，只刪掉紀錄，接著說那些是使用者原本的檔案而停下來。
- 在哪：`skills/init/scripts/init.ts` 的 `removeUnfinished`。
- 怎麼發現的：同 F23，用 Node 的路徑函式確認過，沒有真的在磁碟根目錄跑。
- 影響：要自己刪乾淨才能重來。很少人會把專案放在那裡。
- 修法：改用相對路徑判斷檔案在不在專案裡。

## 決定不修

- web：用動態 `import()` 引用契約套件，lint 擋不到；但這樣拿到的 client 沒有位址，呼叫不會成功。
- web：`next build` 會清掉 `.next/e2e`，只在測試進行中同時 build 才有影響。
- 資料存取：名稱不是 `CreatedAt` 的屬性對到 `created_at` 欄位時不會被填；命名照規範就不會發生。
- 資料存取：必填關聯的子列還被追蹤時刪父層，EF Core 先丟例外（500），不是資料庫擋下的 409。
- 資料存取：Hono 一個 statement 只讀一次時鐘、.NET 的 `CreatedAt`、沒追蹤與版本的檢查，都只靠一次性探測：基線是兩個 core 共用的，這些是各自的防呆。
- 資料存取：拿掉 `DataConventions.Apply` 裡不連帶刪除的那行，測試仍綠（探測的外鍵由 SQL 建）；它只在之後產生的 migration 看得到，模板在那行留了一行原因。
- migration 報告：風險樣式比對的是 EF Core 與 drizzle-kit 現在產出的寫法，升級後寫法若變了，報告會悄悄少列、沒有檢查會紅。它只是第二道提醒，第一道是動手前給使用者確認資料變更（使用者同意不修）。

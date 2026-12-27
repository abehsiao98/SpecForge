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
- 影響：每個有長度上限的欄位都可能再來一次。兩次自動試跑，AI 一次在那個 endpoint 關掉自動驗證自己寫一份，一次停下來問能不能改受保護的 `Api.csproj`。
- 修法：重新設計 `stacks/` 時一起看。

### F12 .NET 兩個人同一瞬間改同一筆時，只能回固定的字

- 現象：規格寫明要看到「這筆待辦剛被別人改過」。平常由程式先比對版本，回的是規格的字；真的同一瞬間才由資料庫擋下，回的是模板固定的字。
- 在哪：`stacks/core/dotnet/skeleton/Api/Infrastructure/ErrorHandling/AppExceptionHandler.cs` 的 `DbUpdateConcurrencyException`，屬於受保護的檔案。
- 怎麼發現的：在沙盒的複本裡跑 `/build` 的前半段（2026-12-27）。
- 影響：很少發生，但 AI 會為了它停下來問能不能改受保護的檔案。
- 修法：重新設計 `stacks/` 時一起看。


### F13 審過的規格補問一題時，把定過的規則全部重列，還多問了規格裡沒有的題目

- 現象：`/build` 發現規格沒寫到的事，交給 `/specify` 問。要決定的只有 1 題，回覆卻先列出審過的 20 條規則，又多了 2 題「還可以問的」。那 2 題是主對話自己想的，規格檔和回報裡都沒有。
- 在哪：`skills/specify/rules/when-to-stop.md`：沒寫題目只從檔案裡標「待確認：」的來，也沒寫審過的一輪不用再列定過的規則。
- 怎麼發現的：使用者試跑（E）第一次停下來問（2026-12-27）。
- 影響：真正要回答的那一題被埋在下面。使用者回「其他這樣就好」之後，那 2 題都變成審過的規則：一條和定過的「打開清單時顯示全部待辦」重複；另一條是「別人的變更要重新打開或重新整理頁面才看得到」，網頁因此要多關掉資料的自動更新，自己操作後也不能重抓清單。
- 修法：試跑結束再改，題目只列標「待確認：」的，審過的一輪只寫這次要決定的。

### F14 `tasks.md` 裡做完的事，重做那一行時又印一次

- 現象：還沒做過的行，交代的事寫成沒有 `[ ]` 的字，打勾之後不會變成 `[x]`；以後重做那一行，腳本就把做完的和新的一起印出來。另外，打勾那一行的每一件原因都會抄到後面每一行，不管有沒有關係：`core/todos/todo-creation` 底下的 5 件，有 4 件是別的 feature 的。
- 在哪：`skills/build/scripts/tasks.ts` 的 `reopen`、`finish` 和 `showNext`。
- 怎麼發現的：試跑（E）的對話紀錄：有 5 次 AI 得自己補一句「其他都已寫完，這次只做這一件」。用丟棄式的專案重現過。
- 影響：靠主對話自己想到補那一句，沒補的話，被叫的 skill 會重做做完的事。
- 修法：試跑結束再改。「使用者同意：…」這種記下來的話要留著，不然會再問一次。

### F15 設計時每找到一件規格沒寫的事，就停下來一次

- 現象：開工後 23 分鐘內停下來 4 次：問 1 題、審改過的規格、再審 1 條使用者說停之後才發現的規則、確認結構變更。資料模型和 API 契約各找到 1 件，就各走一趟 `/specify`，資料模型因此做了 3 次、契約做了 2 次。
- 在哪：`skills/build/SKILL.md` 的「處理要改的」：回報有規格沒寫的事，就馬上叫 `/specify`。
- 怎麼發現的：試跑（E）的對話紀錄。
- 影響：使用者要一直在旁邊等。
- 修法：試跑結束後請使用者選，例如兩個都設計完再一起問、一起審，或說過「其他這樣就好」之後找到的不再停下來審，只寫在完成報告。

### F16 feature 的先後排錯時，沒寫可以先做別行

- 現象：`todo-viewing` 排在 `todo-completion` 前面，但它有一題（新增 3 筆並勾選 1 筆）要能切換完成才驗得到，做到一半卡住。AI 自己先做 `todo-completion` 再回來，兩個都過了，腳本也收得下。
- 在哪：`skills/build/rules/tasks.md` 的「feature 的先後」和「下一行：等腳本印出來才做」。
- 怎麼發現的：試跑（E）的對話紀錄。
- 影響：這次沒事，但照規定做就會卡住。
- 修法：試跑結束再改：排先後時看每一題會用到哪個 feature；做了才發現要等別的 feature 的，先做那一行再回來。

## 決定不修

- web：用動態 `import()` 引用契約套件，lint 擋不到；但這樣拿到的 client 沒有位址，呼叫不會成功。
- web：`next build` 會清掉 `.next/e2e`，只在測試進行中同時 build 才有影響。
- 資料存取：名稱不是 `CreatedAt` 的屬性對到 `created_at` 欄位時不會被填；命名照規範就不會發生。
- 資料存取：必填關聯的子列還被追蹤時刪父層，EF Core 先丟例外（500），不是資料庫擋下的 409。
- 資料存取：Hono 一個 statement 只讀一次時鐘、.NET 的 `CreatedAt`、沒追蹤與版本的檢查，都只靠一次性探測：基線是兩個 core 共用的，這些是各自的防呆。
- 資料存取：拿掉 `DataConventions.Apply` 裡不連帶刪除的那行，測試仍綠（探測的外鍵由 SQL 建）；它只在之後產生的 migration 看得到，模板在那行留了一行原因。
- migration 報告：風險樣式比對的是 EF Core 與 drizzle-kit 現在產出的寫法，升級後寫法若變了，報告會悄悄少列、沒有檢查會紅。它只是第二道提醒，第一道是動手前給使用者確認資料變更（使用者同意不修）。

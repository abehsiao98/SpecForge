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

### F4 `skill-form-sop` 的備份會被當成測試一起跑

- 現象：`claude plugin eval` 會找 plugin 資料夾底下每一個 `skills/<名稱>/evals/`，`skill-temp/` 裡的備份也算，`.gitignore` 擋不住。重構 plugin 的 skill 時，備份裡同名的舊測試會跟著跑。
- 在哪：`skill-form-sop/SKILL.md`「盤點舊規則」第 2 步（備份的位置）和「測試」第 5 步（指令）。
- 怎麼發現的：`/specify` 的付費測試，把放在 `skill-temp/` 的草稿也跑了一遍，多花大約 1 美元。
- 影響：花費多一倍，結果混在一起，分不出是新的還是舊的。
- 修法：待使用者同意。備份裡的 `evals/` 改名成 `old-evals/` 就不會被找到，`backup/new-evals/` 本來就不會（用假 API 測過，Claude Code 2.1.358）。

## 決定不修

- web：用動態 `import()` 引用契約套件，lint 擋不到；但這樣拿到的 client 沒有位址，呼叫不會成功。
- web：`next build` 會清掉 `.next/e2e`，只在測試進行中同時 build 才有影響。
- 資料存取：名稱不是 `CreatedAt` 的屬性對到 `created_at` 欄位時不會被填；命名照規範就不會發生。
- 資料存取：必填關聯的子列還被追蹤時刪父層，EF Core 先丟例外（500），不是資料庫擋下的 409。
- 資料存取：Hono 一個 statement 只讀一次時鐘、.NET 的 `CreatedAt`、沒追蹤與版本的檢查，都只靠一次性探測：基線是兩個 core 共用的，這些是各自的防呆。
- 資料存取：拿掉 `DataConventions.Apply` 裡不連帶刪除的那行，測試仍綠（探測的外鍵由 SQL 建）；它只在之後產生的 migration 看得到，模板在那行留了一行原因。
- migration 報告：風險樣式比對的是 EF Core 與 drizzle-kit 現在產出的寫法，升級後寫法若變了，報告會悄悄少列、沒有檢查會紅。它只是第二道提醒，第一道是動手前給使用者確認資料變更（使用者同意不修）。

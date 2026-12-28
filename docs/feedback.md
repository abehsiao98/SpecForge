# 發現的問題

實際跑過或審查時發現、還沒修的問題，照 `plan.md` 要修它的那一項分組。

- 修完就刪掉那一個。編號不重用，所以會跳號。
- 決定不修的移到最後一節，寫一句說明，之後不再提。

## 改 skill 時修

### F23 `/specify` 有時沒請使用者審就結束

- 問題：別的 skill 叫它，而且附上的每一件使用者都選過時，就不再請使用者審。有兩種情況不該跳過：使用者在 `/build` 裡提新需求，整輪會沒有審過；做到一半改規格，定案要給使用者看差異、確認。讀規則看出來的，還沒重現。
- 位置：`skills/specify/SKILL.md`「交給使用者審」第 5 步。這一步是跟著「先照建議設計完」加進來的，使用者選的不是那個做法。
- 修法：只有設計時一次問完的那幾件可以跳過，因為會和規格結構變更一起確認；其他的都要審。

### F24 使用者剛審過的規則，`/build` 又問一次

- 問題：做到一半使用者改了驗收 Gherkin，`tasks.ts` 會在「確認結構變更」那一行底下寫「驗收改了 …」。規定把那一行底下的每一件都當成要確認的，所以資料表和 API 都沒變也會停下來問。
- 位置：`skills/build/rules/structure-change.md`「要確認的」最後一條。那些字是 `skills/build/scripts/tasks.ts` 的 `begin` 寫的。
- 修法：和「最多停 2 次」一起改，只確認規格結構變更，和這次問完定下來的規則。

### F25 產品專案放在別的 git repo 的子資料夾時，`/build` 漏掉畫面，也重做做完的規則

- 問題：兩件都實測過，都不會提示。專案有自己的 git repo 就沒事，`init` 平常會建。
  - `tasks.md` 沒有「畫面：…」那幾行，所以畫面不會和雛形比，第一輪就會這樣。
  - 做到一半加一條規則，那個 feature 原本的每一條也寫成「加上」，做完的會再做一次；拿掉的規則不會提。
- 位置：`skills/build/scripts/tasks.ts` 的 `begin`（看雛形有沒有改）和 `textAt`（讀上次的 Gherkin）。git 給的路徑有的從 repo 最上層算，有的從專案算。
- 修法：路徑一律從專案算起。`scripts/tasks.test.ts` 加一個測試：同一個專案放在 repo 最上層和子資料夾，結果要一樣。

### F28 產品專案直接建在磁碟根目錄時，`init` 重跑清不掉上次的檔案

- 問題：在 `P:\` 這種位置重跑 `init`，上次產生的檔案清不掉，還會說那些是使用者原本的檔案。很少人會這樣放。
- 位置：`skills/init/scripts/init.ts` 的 `removeUnfinished`。根目錄已經以分隔符號結尾，又再加一個去比對。
- 修法：改用相對路徑判斷檔案在不在專案裡。

### F29 `init` 重跑前，不一定會先告訴使用者要刪掉什麼

- 問題：沒建好再跑一次，會刪掉上次產生的資料夾，後來放進去的檔案也一起刪。規定寫了確認時要先說，但是沒有一步去看有沒有上次的紀錄，AI 沒想到就不會說。
- 位置：`skills/init/scripts/init.ts` 的 `probe`，和 `skills/init/rules/questions.md`「確認時列出什麼」。
- 修法：`probe` 也印出有沒有上次沒建好的，AI 照著列。

### F30 幾句話會讓 AI 看錯意思

- 問題和位置：
  - `skills/specify/SKILL.md`「寫驗收 Gherkin」第 5 步的「使用者只說了那幾件」：同一個 Phase 的「那幾件」有兩種意思，看錯就會提早結束。
  - 憲法最後一條「派出去的 AI」：只寫 [UNDECIDED] 寫進回報，沒寫 [ASK] 和 [CONFIRM] 也是，現在靠 `shared-rules/report.md` 補充。
  - `skills/write-interface-gherkin/scripts/audit.ts` 開頭的說明：看起來像整條規則都比，其實只比標題。
- 修法：都直接改原本那一句。第一句寫明是以前就寫過的需求和成品的問題。憲法寫明不能問使用者，[ASK]、[CONFIRM] 和 [UNDECIDED] 都寫進回報，`report.md` 重複的就刪掉，只留寫在哪一項。第三句寫明只比標題，例子由審測試的 Claude 看。

## 模板收尾時修

### F1 契約的參數用 `content` 寫，.NET 的 endpoint 每個請求都回 500

- 問題：參數用 `content` 而不是 `schema` 寫時，契約 lint 會過，但 .NET 的那個 endpoint 全壞，錯誤訊息看不出原因。
- 位置：`stacks/core/dotnet/skeleton/Api/Infrastructure/Http/Contract.cs` 的 `ParametersOf`。
- 修法：還沒定，先列給使用者選。

### F2 契約 lint 誤報「整數要寫 format」，可以是 null 的引用也沒有寫法

- 問題：沒寫 `type` 的 schema（`{}`、只寫 `enum`、`nullable` 加 `allOf`）都被報成整數沒寫 format。可以是 null 的引用補上 `type` 之後，物件的能過，列舉的又被文字長度的規則擋。`design-api` 會卡在這裡。
- 位置：`stacks/shared/contract/skeleton/redocly.yaml` 的 `rule/integer-format`，`where` 少了 `defined: true`。`stacks/shared/project/techstack.template.md` 也沒寫可以是 null 的引用怎麼寫。
- 修法：還沒定，先列給使用者選。

### F3 .NET 把列舉存成 C# 的名稱，不是契約的值

- 問題：.NET 存 `Active`，DBML 和 Hono 存契約的值 `active`。照 DBML 在 migration 補值的資料，.NET 查不到。
- 位置：`stacks/core/dotnet/skeleton/Api/Infrastructure/Data/DataConventions.cs`。
- 修法：改存 `ContractEnums` 的字串；只在資料庫用的列舉，值照 DBML 寫。

### F9 .NET 的長度檢查把一個表情符號算成 2 個字

- 問題：契約、資料庫和網頁都算 1 個字。上限 100 字時，60 個表情符號網頁放行、後端拒絕。自動檢查回的又是英文，給不了規格寫的字，所以 AI 會把那個 endpoint 的檢查關掉，以後新加的欄位就沒人檢查。
- 位置：`stacks/core/dotnet/skeleton/Api/Program.cs` 的 `AddValidation()`。
- 修法：長度照契約的算法，也要能回規格寫的字。

### F12 .NET 兩個人同一瞬間改同一筆時，只能回模板固定的字

- 問題：平常由程式先比對版本，回得了規格寫的字；真的同一瞬間才由資料庫擋下，就回不了。很少發生，但 AI 會為了它停下來問能不能改受保護的檔案。
- 位置：`stacks/core/dotnet/skeleton/Api/Infrastructure/ErrorHandling/AppExceptionHandler.cs` 的 `DbUpdateConcurrencyException`。
- 修法：讓功能可以指定這時要回的字。

### F22 .NET 收下契約沒有的欄位，文字帶 NUL 字元時回 500

- 問題：契約寫了不收多的欄位，.NET 還是收下並悄悄丟掉，打錯欄位名稱的人不會知道。文字裡有 `\u0000` 時回 500，不是 400。Hono 還沒查。
- 位置：`stacks/core/dotnet/skeleton/Api/Infrastructure/Http/ContractJson.cs`。
- 修法：兩種都擋下，回 400。

### F5 web 的測試準備超過 100 筆資料，會被 core 的限流擋下

- 問題：測試從 API 準備資料，超過每秒 100 個請求就拿到 429。每個專案的 AI 都要自己寫「被擋就等一秒再試」，沒寫的話測試時過時不過。
- 位置：每個 core 的 `stack.ts` 的 `testServer.env`。
- 修法：在那裡把 `RATE_LIMIT_PER_SECOND` 調高。

### F8 web 的測試很慢

- 問題：第一輪試跑 158 分鐘，網頁占 99 分。45 題跑一次要 2 到 3 分鐘，而且一次只跑一題。拆開量：每跑一次先花 7 到 9 秒啟動（測試資料庫 3 秒、core 1 到 3 秒、web 2 秒），過一題 0.6 秒，還沒做的一題要等滿逾時。
- 位置：`stacks/web/nextjs/skeleton/playwright.config.ts` 的 `webServer` 和 `workers: 1`。
- 修法：還沒定。每一題都會清空同一個測試資料庫，所以現在不能同時跑。

### F20 網頁只跑一個 feature 的指令，會多跑別的 feature

- 問題：用標題篩選，別的 feature 有同樣的字也會跑：要跑 9 題，實際跑了 15 題，多的都還沒做，只能等到逾時。
- 位置：`stacks/web/nextjs/rules/nextjs-web.md` 的「聚焦執行」。
- 修法：改成用檔名篩選，例如 `playwright test todo-creation`。`just test-<端>` 也要能指定 feature。

### F21 裝模板已經寫死版本的套件，還要使用者按同意

- 問題：第一次做畫面時裝 Tailwind、TanStack Query 和 shadcn，停下來 2 次、等了 7 分鐘。使用者離開的話，整輪停在那裡。
- 位置：`stacks/shared/project/module.ts` 和 `stacks/web/nextjs/stack.ts` 的 `packageCommands`。
- 修法：每個網頁都會用到的套件直接裝在模板裡。測試結束時拍照的程式、每個人各用一個瀏覽器的工具也放進去，現在每個專案都會重寫一次。

### F31 產品專案的 `.gitignore` 沒有 `skill-temp/`

- 問題：照雛形改畫面時，照片暫時放在 `skill-temp/`。做到一半中斷的話，只靠 AI 在 commit 之前記得刪，不然會一起存進去。
- 位置：`stacks/shared/project/skeleton/.gitignore`。
- 修法：加一行 `skill-temp/`。

## 更新技術時修

### F6 模板鎖定的開發工具帶進 7 到 8 個已知漏洞

- 問題：新的產品專案跑 `just audit` 會列出 7 個（1 個 critical、5 個 high、1 個 moderate），選 Hono 的再多 1 個 moderate。`/build` 每次的完成報告都會列。只有開發時用，成品用不到。
- 位置：`packages/contracts` 的 `@hey-api/openapi-ts` 帶進 `cross-spawn`、`js-yaml`、`semver`，Hono core 的 `drizzle-kit` 帶進 `esbuild`。
- 修法：兩個都已經是最新版，更新修不掉（2026-12-28 查）。查能不能指定它們帶進來的套件用修好的版本。

### F26 更新技術驗證到一半中斷，再開時可能不會接著驗證

- 問題：每一項改完就標「改好了」，有沒有驗證過沒有另外記。中斷後再開，可能被當成都做完了，沒驗過的版本就留在電腦裡。讀規則看出來的，還沒重現。
- 位置：`.claude/skills/upgrade-stacks/SKILL.md`「判斷要做什麼」第 3 步，和 `.claude/skills/upgrade-stacks/rules/change.md`「做到哪裡」。
- 修法：決定的紀錄還在就當作還沒做完，推上去才刪。

### F27 查新版的程式是自己寫的，現成的指令就做得到

- 問題：210 行要自己維護。npm 標 `deprecated: false` 的版本還會被當成停用而漏掉，今天寫死的套件剛好沒碰到。
- 位置：`.claude/skills/upgrade-stacks/scripts/upgrade-inventory.ts`。
- 修法：把 `stacks/` 寫死的套件全寫進一個臨時專案，再跑現成的指令。不要在建好的產品專案裡跑：那樣只看得到根目錄的套件，15 個新版只找到 1 個。2026-12-28 用臨時專案實測：
  - npm：`pnpm install --lockfile-only`，再 `pnpm outdated`，15 個全找到，14 秒。
  - .NET：`dotnet restore`，再 `dotnet list package --outdated`，7 個找到 6 個，56 秒，只少 `dotnet-ef`。
  - `dotnet-ef` 和 Docker 映像另外查。

## 決定不修

- web 用動態 `import()` 引用契約套件，lint 擋不到。這樣拿到的 client 沒有位址，呼叫不會成功。
- `next build` 會清掉 `.next/e2e`。只有測試進行中同時 build 才有影響。
- 名稱不是 `CreatedAt` 的屬性對到 `created_at` 欄位時，不會自動填。命名照規範就不會發生。
- 必填關聯的子列還被追蹤時刪父層，EF Core 先丟例外，回 500 而不是 409。
- Hono 一個 statement 只讀一次時鐘，.NET 的 `CreatedAt`、沒追蹤與版本的檢查，都只用一次性的探測驗過。基線是兩個 core 共用的，這些是各自的防呆。
- 拿掉 `DataConventions.Apply` 裡不連帶刪除的那一行，測試還是綠的。它只影響之後產生的 migration，模板在那一行留了原因。
- migration 報告只認得 EF Core 和 drizzle-kit 現在的寫法，升級後可能悄悄少列。它是第二道提醒，第一道是動手前給使用者確認。

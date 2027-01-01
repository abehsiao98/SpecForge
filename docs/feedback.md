# 發現的問題

實際跑過或審查時發現、還沒修的問題，照 `plan.md` 要修它的那一項分組。

- 修完就刪掉那一個。編號不重用，所以會跳號。
- 決定不修的移到最後一節，寫一句說明，之後不再提。

## 把模板做好時修

### F9 .NET 的長度檢查把一個表情符號算成 2 個字

- 問題：契約、資料庫和網頁都算 1 個字。上限 100 字時，60 個表情符號網頁放行、後端拒絕。自動檢查回的又是英文，給不了規格寫的字，所以 AI 會把那個 endpoint 的檢查關掉，以後新加的欄位就沒人檢查。
- 位置：body 在 `stacks/core/dotnet/skeleton/Api/Program.cs` 的 `AddValidation()`，網址的參數在 `Api/Infrastructure/Http/ContractParameters.cs` 的 `TextCheck`。
- 修法：長度照契約的算法，也要能回規格寫的字。

### F12 .NET 兩個人同一瞬間改同一筆時，只能回模板固定的字

- 問題：平常由程式先比對版本，回得了規格寫的字；真的同一瞬間才由資料庫擋下，就回不了。很少發生，但 AI 會為了它停下來問能不能改受保護的檔案。
- 位置：`stacks/core/dotnet/skeleton/Api/Infrastructure/ErrorHandling/AppExceptionHandler.cs` 的 `DbUpdateConcurrencyException`。
- 修法：讓功能可以指定這時要回的字。

### F22 .NET 收下契約沒有的欄位，文字帶 NUL 字元時回 500

- 問題：契約寫了不收多的欄位，兩個 core 還是收下並悄悄丟掉，打錯欄位名稱的人不會知道。文字裡有 `\u0000` 時，.NET 回 500，不是 400；Hono 的檢查也沒有擋。
- 位置：`stacks/core/dotnet/skeleton/Api/Infrastructure/Http/ContractJson.cs`。
- 修法：兩種都擋下，回 400。

### F74 契約的 `pattern` 沒寫 `^` 和 `$` 時，兩個 core 收的資料不一樣

- 問題：2026-12-31 契約寫 `pattern: '\S'`（至少一個不是空白的字），契約的 lint 沒有擋。Hono 只要裡面有就收，.NET 要整串都符合，所以標題「買牛奶」在 .NET 回 400。body 的欄位實際碰到，path 和 query 還沒查。
- 位置：`stacks/shared/contract/skeleton/redocly.yaml`；.NET 用的是產生的程式上的 `RegularExpression`。
- 修法：契約的 lint 規定 `pattern` 要用 `^` 開頭、`$` 結尾，兩個 core 就會一樣。

### F75 標題要「去掉前後空白再算長度」時，契約寫不出來，字數會算錯

- 問題：2027-01-01 試跑（Hono），規格是「去掉前後空白後最多 100 字」。契約的 `maxLength` 只能算整串，AI 就把長度塞進 `pattern`（`^\s*\S(.{0,98}\S)?\s*$`），而它把一個表情符號算成 2 個字：51 個就被拒絕，網頁也跟著這樣算。一般文字沒事，所以測試全綠。
- 位置：`stacks/shared/project/techstack.template.md` 的「字串長度」只說不收前後空白，沒說規格要去掉空白時由誰去掉。
- 修法：使用者選了由 `core` 去掉（`decisions.md`「規格」）。長度只用 `maxLength` 寫，契約的 lint 擋下在 `pattern` 裡寫長度的。和 F9 一起修。

### F76 輸入不合契約時，core 回的是通用文字，不是規格寫的

- 問題：規格寫「看到錯誤提示 "標題最多 100 字"」，core 的 `detail` 和 `errors` 只有自動檢查的通用文字。試跑時 web 自己又寫了一次同樣的檢查和提示，和「畫面的文字一律用 core 給的」（`plan.md`「web 的固定做法」）矛盾。以後的手機 App 還要再寫一次。綁定只驗狀態碼和欄位，所以測試看不出來。
- 位置：Hono 是 `stacks/core/hono/skeleton/src/infrastructure/http/validate.ts`，.NET 見 F9。
- 修法：使用者選了由 `core` 回，提示寫在契約（`decisions.md`「規格」）。改兩個 core、契約的 lint 和綁定的檢查。

### F21 裝模板已經寫死版本的套件，還要使用者按同意

- 問題：第一次做畫面時裝 Tailwind、shadcn 等套件，停下來 2 次、等了 7 分鐘。使用者離開的話，整輪停在那裡。
- 位置：`stacks/shared/project/module.ts` 和 `stacks/web/nextjs/stack.ts` 的 `packageCommands`。
- 修法：每個網頁都會用到的套件直接裝在模板裡。

### F46 shadcn 的 chart 裝不起來

- 問題：它依賴 `recharts`，再依賴 `reselect@5.1.1`。pnpm 判斷這一版的發佈來源比以前不可信，可能被盜用，所以整個安裝停下。2026-12-31 實測。產品要畫圖表時會卡住。
- 位置：`stacks/web/nextjs/stack.ts` 的套件清單。
- 修法：先查 `reselect` 那一版是不是真的有問題。沒問題就把能裝的版本寫死；有問題就換別的圖表套件。不關掉 pnpm 的這道檢查。

### F55 網頁直接呼叫 API 時，失敗了沒有人知道

- 問題：契約產生的函式失敗時不丟例外，只放在回傳的 `error`。沒看它的話，畫面當作成功。經過 TanStack Query 的不會這樣。
- 位置：`stacks/web/nextjs/skeleton/lib/api.ts`。
- 修法：做「錯誤解析」時一起定。

## 第二輪試跑前修

### F77 `/build-product` 途中停下來問太多次

- 問題：2027-01-01 用一個小功能（新增待辦，6 條規則）試跑，停了 9 次，直到使用者說「你決定」。目標是最多 2 次（`plan.md`「第二輪試跑」）。
  - 裝套件 2 次（F21）。
  - 確認新的資料表 1 次：設計好的停法。
  - 標題前後有空白時怎麼算 100 字：審綁定才問，設計 API 時就看得出來。
  - 很少碰到的畫面狀況 3 題：還沒存好就打下一筆、日期只填一半、存好後那一半日期清不清掉。都是網頁寫完、重構時才發現的，第三題是回答第二題引出來的。每一題都要回到設計重跑一遍。
  - 把回答過的再確認一次，共 2 次：使用者 2027-01-01 決定維持。
- 位置：`shared-rules/decide.md` 寫畫面細節由 AI 決定，卻沒說很少碰到的操作狀況算不算；`shared-rules/report.md` 的「要問使用者的」又要每個 skill 把沒講到的都列出來。重構和審查的 skill 也會提新的題目。
- 修法：還沒定，先列給使用者選。

### F78 做到一半改規格，原本寫對的 `green` 會變成錯的，要多做一次綁定

- 問題：綁定的 `green` 只能寫這一輪新增或改過的例子。同一輪裡再改規格時，「先紅」的起點跟著往後移，之前寫的 `green` 就不算新的了，`just accept-red` 沒過，要再改、再審一次綁定。2027-01-01 試跑碰到一次。
- 位置：`skills/write-bindings/rules/bindings.md` 只說刪掉「上一輪」留下的；檢查在 `stacks/shared/acceptance/skeleton/packages/acceptance/src/cli.ts`。
- 修法：規定改成不是這次新增或改過的例子就刪掉。

## 更新技術時修

### F6 模板鎖定的開發工具帶進 7 到 8 個已知漏洞

- 問題：新的產品專案跑 `just audit` 會列出 7 個（1 個 critical、5 個 high、1 個 moderate），選 Hono 的再多 1 個 moderate。`/build-product` 每次的完成報告都會列。只有開發時用，成品用不到。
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

- `new-project` 沒建好再跑一次，會刪掉上次產生的資料夾，後來放進去的檔案也一起刪，不一定會先告訴使用者。
- 產品專案直接建在磁碟根目錄（例如 `P:\`）時，`new-project` 重跑清不掉上次的檔案。很少人會這樣放。
- web 用動態 `import()` 引用契約套件，lint 擋不到。這樣拿到的 client 沒有位址，呼叫不會成功。
- `next build` 會清掉 `.next/e2e`。只有測試進行中同時 build 才有影響。
- 名稱不是 `CreatedAt` 的屬性對到 `created_at` 欄位時，不會自動填。命名照規範就不會發生。
- 必填關聯的子列還被追蹤時刪父層，EF Core 先丟例外，回 500 而不是 409。
- Hono 一個 statement 只讀一次時鐘，.NET 的 `CreatedAt`、沒追蹤與版本的檢查，都只用一次性的探測驗過。基線是兩個 core 共用的，這些是各自的防呆。
- 拿掉 `DataConventions.Apply` 裡不連帶刪除的那一行，測試還是綠的。它只影響之後產生的 migration，模板在那一行留了原因。
- migration 報告只認得 EF Core 和 drizzle-kit 現在的寫法，升級後可能悄悄少列。它是第二道提醒，第一道是動手前給使用者確認。
- Hono 的資料列時鐘（`rows.ts` 的 `setRowClock`）整個程序共用一個：Drizzle 自動填值的函式不收參數，時鐘傳不進去。正式執行時只有一個 app。唯一鍵對應的欄位（`conflicts.ts`）也是共用的，載入後就不變。

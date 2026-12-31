# 發現的問題

實際跑過或審查時發現、還沒修的問題，照 `plan.md` 要修它的那一項分組。

- 修完就刪掉那一個。編號不重用，所以會跳號。
- 決定不修的移到最後一節，寫一句說明，之後不再提。

## 把模板做好時修

### F1 契約的參數用 `content` 寫，.NET 的 endpoint 每個請求都回 500

- 問題：參數用 `content` 而不是 `schema` 寫時，契約 lint 會過，但 .NET 的那個 endpoint 全壞，錯誤訊息看不出原因。
- 位置：`stacks/core/dotnet/skeleton/Api/Infrastructure/Http/Contract.cs` 的 `ParametersOf`。
- 修法：還沒定，先列給使用者選。

### F2 契約 lint 誤報「整數要寫 format」，可以是 null 的引用也沒有寫法

- 問題：沒寫 `type` 的 schema（`{}`、只寫 `enum`、`nullable` 加 `allOf`）都被報成整數沒寫 format。可以是 null 的引用補上 `type` 之後，物件的能過，列舉的又被文字長度的規則擋。`design-api` 會卡在這裡。
- 位置：`stacks/shared/contract/skeleton/redocly.yaml` 的 `rule/integer-format`，`where` 少了 `defined: true`。`stacks/shared/project/techstack.template.md` 也沒寫可以是 null 的引用怎麼寫。
- 修法：還沒定，先列給使用者選。

### F9 .NET 的長度檢查把一個表情符號算成 2 個字

- 問題：契約、資料庫和網頁都算 1 個字。上限 100 字時，60 個表情符號網頁放行、後端拒絕。自動檢查回的又是英文，給不了規格寫的字，所以 AI 會把那個 endpoint 的檢查關掉，以後新加的欄位就沒人檢查。
- 位置：body 在 `stacks/core/dotnet/skeleton/Api/Program.cs` 的 `AddValidation()`，網址的參數在 `Api/Infrastructure/Http/ContractParameters.cs` 的 `TextCheck`。
- 修法：長度照契約的算法，也要能回規格寫的字。

### F12 .NET 兩個人同一瞬間改同一筆時，只能回模板固定的字

- 問題：平常由程式先比對版本，回得了規格寫的字；真的同一瞬間才由資料庫擋下，就回不了。很少發生，但 AI 會為了它停下來問能不能改受保護的檔案。
- 位置：`stacks/core/dotnet/skeleton/Api/Infrastructure/ErrorHandling/AppExceptionHandler.cs` 的 `DbUpdateConcurrencyException`。
- 修法：讓功能可以指定這時要回的字。

### F22 .NET 收下契約沒有的欄位，文字帶 NUL 字元時回 500

- 問題：契約寫了不收多的欄位，.NET 還是收下並悄悄丟掉，打錯欄位名稱的人不會知道。文字裡有 `\u0000` 時回 500，不是 400。Hono 還沒查。
- 位置：`stacks/core/dotnet/skeleton/Api/Infrastructure/Http/ContractJson.cs`。
- 修法：兩種都擋下，回 400。

### F74 契約的 `pattern` 沒寫 `^` 和 `$` 時，兩個 core 收的資料不一樣

- 問題：2026-12-31 契約寫 `pattern: '\S'`（至少一個不是空白的字），契約的 lint 沒有擋。Hono 只要裡面有就收，.NET 要整串都符合，所以標題「買牛奶」在 .NET 回 400。body 的欄位實際碰到，path 和 query 還沒查。
- 位置：`stacks/shared/contract/skeleton/redocly.yaml`；.NET 用的是產生的程式上的 `RegularExpression`。
- 修法：契約的 lint 規定 `pattern` 要用 `^` 開頭、`$` 結尾，兩個 core 就會一樣。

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

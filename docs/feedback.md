# 發現的問題

實際跑過或審查時發現、還沒修的問題，照 `plan.md` 要修它的那一項分組。

- 修完就刪掉那一個。編號不重用，所以會跳號。
- 決定不修的移到最後一節，寫一句說明，之後不再提。

## 驗證做好的標準時修

2026-12-31 由沒看過設計討論的 AI 寫樣本實際跑過找到的。.NET 的架構測試要 Docker，那次沒跑，標「推論」的是讀程式看出來的。

### F57 Hono 的交易裡回傳 `err()`，寫到一半的資料會存下來

- 問題：Drizzle 只有丟例外才 rollback，正常 return 就 commit。但 lint 不准 `throw new`，所以先寫訂單、再發現庫存不足時，使用者看到失敗，訂單卻存在。最嚴重的一個：是規則把 AI 推向錯的寫法。
- 位置：`stacks/core/hono/skeleton/eslint.rules.ts` 的 `refusalBans`，和 `src/infrastructure/db/`。
- 修法：模板提供一個交易函式，回傳 `err` 時自動 rollback，lint 禁止直接呼叫 `db.transaction`。要用真的 PostgreSQL 驗。

### F58 .NET 放在 `Infrastructure/` 的業務程式沒檢查

- 問題：吞資料庫的錯、公開的 setter、靜態的 `Dictionary`、沒等的 `SaveChangesAsync`，build 都過；架構測試多半只看 Features、Domain 和 Entities（推論）。
- 位置：`stacks/core/dotnet/skeleton/Tests/Architecture/BusinessCodeTests.cs`。
- 修法：`Infrastructure/` 只准有模板的檔案、資料表和它的設定，其他的一律紅。

### F59 .NET 的 `row!.Name` 沒擋

- 問題：架構測試只認 `null!` 和 `default!`。找不到資料時回 500，不是 404。
- 位置：`BusinessCodeTests.cs` 的 `NullForgiven`。
- 修法：擴大到每一種 `!`。

### F60 兩個 core 都可以多次寫入而沒有包交易

- 問題：中途失敗會留下一半的資料。工具很難判斷準。
- 位置：`skills/refactor-product-code/rules/problems.md`。
- 修法：列成要找的問題。

### F61 .NET 讀出整張表才用程式篩選、分頁

- 問題：比較查詢次數的檢查也抓不到，因為次數不變。
- 位置：`BusinessCodeTests.cs`。
- 修法：架構測試比對同一行的寫法，隔幾行才篩選的由 `refactor-product-code` 找。

### F62 `just check` 跑到 0 個 .NET 測試也算過

- 問題：`dotnet test --filter` 對不到測試時結束碼是 0。「0 個算失敗」只有 `new-project` 建專案時檢查。
- 位置：`skills/new-project/scripts/new-project.ts` 的 `CHECK_COMMANDS`。
- 修法：讓 `just check` 也檢查。

### F63 .NET 的架構測試要有 Docker 才能跑

- 問題：和 BDD 測試同一個專案，一啟動就先開資料庫的容器，Docker 沒開就全紅。
- 位置：`stacks/core/dotnet/skeleton/Tests/Hooks/ContainerHooks.cs`。
- 修法：拆成自己的測試專案。先做這個，F58、F59、F61 才能在沒有 Docker 的電腦驗。

### F64 故意寫錯的樣本沒涵蓋全部的規則

- 問題：哪一條規則失效了，不會有人知道。.NET 缺功能互相引用、Domain 引用 Infrastructure、sealed、讀設定、關警告、endpoint 對契約；Hono 有 16 種。另外只比對規則的名稱，Hono 幾十條禁令共用 `no-restricted-syntax`，分不出是不是對的那條擋下。
- 位置：`scripts/bad-code/`。
- 修法：補樣本，標記也能寫出要看到的訊息。

### F65 還沒擋的資安寫法

- 問題：兩個 core 請求使用者給的網址；.NET 用使用者給的名稱讀檔案，和把個人資料寫進 log。
- 位置：兩個 core 的 lint 設定和架構測試。
- 修法：還沒定。正常呼叫外部服務和讀檔案的寫法不能一起擋掉。

### F66 規範叫 AI 跑 `dotnet format`，它和 build 的標準不一樣

- 問題：它會報 286 處 `var`（`IDE0008`），build 卻放行。照做會改到大量檔案，包含受保護的。
- 位置：`stacks/core/dotnet/rules/dotnet-api.md` 的技術棧、共用的 `.editorconfig`。
- 修法：兩邊改成同一個標準，並放進檢查。

### F67 其他漏擋的小地方

- 問題：Hono 沒看 `Result` 就往下走；`/** @public */` 讓 Knip 略過沒人用的 export；web 把查詢結果複製進 `useState`。
- 位置：TypeScript 的 lint 設定、`knip.json` 和 `refactor-product-code` 的規定。
- 修法：能用設定擋的就擋，不能的由 `refactor-product-code` 找。

### F68 .NET 的型別該 `internal` 卻都寫成 `public`

- 問題：看得到的範圍比需要的大，分析器還因此要求每個方法都寫 `ArgumentNullException.ThrowIfNull`，模板裡有 25 行，AI 也得跟著寫。
- 位置：`stacks/core/dotnet/` 的 `skeleton/Api/`、`probe/` 和規範的範例；`skeleton/.editorconfig` 關掉了 `CA1515`。
- 修法：全部改成 `internal`，只有契約產生的型別維持 `public`；打開 `CA1515`。

### F69 .NET 只有自己用的 `public` 方法，寫在 endpoint 和 `record` 裡不會紅

- 問題：架構測試跳過每一個有實作介面的類別，而 endpoint 都實作 `IEndpointModule`，`record` 都實作 `IEquatable`。
- 位置：`BusinessCodeTests.cs` 的 `MethodsOnlyTheirOwnClassCallsShouldBePrivate`。
- 修法：只放行介面和基底類別要求的那幾個方法，不跳過整個類別。

### F70 TypeScript 還有現成的規則能擋的寫法

- 問題：Hono 功能裡的 class 該 private 的沒有寫也不會紅；`Promise.allSettled` 吞掉錯誤；裡外同名的變數；`reduce` 裡一直展開物件（Biome 只警告，檢查還是過）；`{list.length && …}` 在畫面印出 0；寫死在 `style` 裡的顏色和間距。
- 位置：`stacks/core/hono/skeleton/eslint.rules.ts`、`stacks/web/nextjs/skeleton/` 和共用的 `biome.json`。
- 修法：打開內建的規則，沒有的用 `no-restricted-syntax` 擋。不加套件。

### F71 模板裡過時和多餘的寫法

- 問題：`tseslint.config()` 已經標成 deprecated。.NET 規範的範例要 AI 替每個 Handler 另寫一組 Command 和 Result，只是把契約的欄位再抄一次。
- 位置：`stacks/shared/languages/typescript/skeleton/packages/eslint-config/index.ts`、`stacks/core/dotnet/rules/dotnet-api.md`「Endpoint Auto-Discovery」。
- 修法：改用 ESLint 的 `defineConfig()`；範例的 Handler 直接收契約的型別。

### F72 會動但寫得爛、工具很難判斷準的寫法

- 問題：檢查全過，`refactor-product-code` 的規定也沒寫到：
  - 先讀出數量再寫回，兩個人同時送出就會算錯。
  - 查詢藏在另一個函式裡，再一筆一筆呼叫。
  - 網頁把 props 複製進 `useState`；分頁和篩選不放網址；載入或存檔失敗時畫面沒有提示。
- 位置：`skills/refactor-product-code/rules/problems.md`。
- 修法：和 F60 一起列成要找的問題，再重跑這個 skill 的測試。

## 通用測試前修

### F36 修成品時，問使用者畫面要改成怎樣

- 問題：同一次試跑，動手前先問了提示要出現在哪裡。畫面的細節照 `shared-rules/decide.md` 由 AI 決定，不該問。它建議、使用者也選的「浮在視窗底部」，不合雛形的規定：提示要在剛操作的地方旁邊。那個選項寫的「清單不跳動、下一次操作才消失」還變成要驗的：F35 第一次審到的 3 件都從這裡來，畫面做完後又為它多改一次雛形、多跑一次全部的網頁測試。
- 位置：`skills/build-product/SKILL.md`「找出哪裡不對」，沒有載入 `shared-rules/decide.md`。
- 修法：在那裡載入。畫面改成怎樣由 AI 決定，寫進完成報告。

### F37 改完雛形沒有馬上存成 commit

- 問題：`skills/build-product/SKILL.md`「做下一行」第 9 步要它先回「準備」存 commit，但腳本打勾後就印出下一行，它照印出來的往下做，14 分鐘後才存。這次沒有影響，後面的步驟會補存。
- 位置：`skills/build-product/scripts/tasks.ts` 的 `showNext`。
- 修法：「雛形」打勾後，腳本不印下一行，改印先跑 `start`，第 9 步就能拿掉。

### F39 畫面和雛形一樣、不用改，還是重跑全部的網頁測試

- 問題：2026-12-29 比了兩次畫面，兩次都沒有要改的，還是各重跑一次全部的網頁測試，多等 3 分半。那時測試剛全過，程式也沒再動過。
- 位置：`skills/write-product-code/SKILL.md`「照雛形改畫面」第 8、9 步，不管有沒有改都跑。
- 修法：沒有不一樣的地方就直接回報，不跑。

## 做通用測試時修

### F3 .NET 把列舉存成 C# 的名稱，不是契約的值

- 問題：.NET 存 `Active`，DBML 和 Hono 存契約的值 `active`。照 DBML 在 migration 補值的資料，.NET 查不到；同一份綁定去寫或驗資料庫，一定有一個 core 會錯。
- 位置：`stacks/core/dotnet/skeleton/Api/Infrastructure/Data/DataConventions.cs`。
- 修法：改存 `ContractEnums` 的字串；只在資料庫用的列舉，值照 DBML 寫。

### F5 web 的測試準備超過 100 筆資料，會被 core 的限流擋下

- 問題：測試從 API 準備資料，超過每秒 100 個請求就拿到 429。每個專案的 AI 都要自己寫「被擋就等一秒再試」，沒寫的話測試時過時不過。突變測試的請求更多。
- 位置：每個 core 的 `stack.ts` 的 `testServer.env`。
- 修法：在那裡把 `RATE_LIMIT_PER_SECOND` 調高。資料改成直接寫進資料庫之後也還是要做。

### F8 web 的測試很慢

- 問題：第一輪試跑 158 分鐘，網頁占 99 分。45 題跑一次要 2 到 3 分鐘，而且一次只跑一題。拆開量：每跑一次先花 7 到 9 秒啟動（測試資料庫 3 秒、core 1 到 3 秒、web 2 秒），過一題 0.6 秒，還沒做的一題要等滿逾時。
- 位置：`stacks/web/nextjs/skeleton/playwright.config.ts` 的 `webServer` 和 `workers: 1`。
- 修法：寫通用測試的計畫時定。每一題都會清空同一個測試資料庫，所以現在不能同時跑。

### F20 網頁只跑一個 feature 的指令，會多跑別的 feature

- 問題：用標題篩選，別的 feature 有同樣的字也會跑：要跑 9 題，實際跑了 15 題，多的都還沒做，只能等到逾時。
- 位置：`stacks/web/nextjs/rules/nextjs-web.md` 的「聚焦執行」。
- 修法：`just` 加一個只跑一端一個 feature 的指令，用檔名選，不用標題。

### F31 產品專案的 `.gitignore` 沒有 `skill-temp/`

- 問題：照雛形改畫面時，照片暫時放在 `skill-temp/`。做到一半中斷的話，只靠 AI 在 commit 之前記得刪，不然會一起存進去。
- 位置：`stacks/shared/project/skeleton/.gitignore`。
- 修法：加一行 `skill-temp/`。

### F34 web 的測試檢查「看到提示」，提示在畫面外也會過

- 問題：步驟用 Playwright 的 `toBeVisible` 檢查，捲到畫面外的也算看得到，所以清單很長、捲到最下面勾選而被擋下時，清單最上面的提示看不到，測試還是綠的。2026-12-28 實測：51 筆的清單捲到最下面，`toBeVisible` 過，`toBeInViewport` 不過；只有 3 筆時兩種都過。
- 位置：現在由 AI 替每個專案寫步驟，`stacks/web/nextjs/rules/nextjs-web.md` 沒有提到。
- 修法：通用測試碼檢查操作之後才出現的提示，一律用 `toBeInViewport`。清單會變長的，`write-bindings` 加一個例子：先放到要捲動才看得完，再操作最下面那一筆。

### F35 審測試一次比一次嚴，成品一直沒開始修

- 問題：2026-12-28 修「捲到下面勾選被擋下，看不到提示」，使用者回答後 6 分鐘，測試就已經因為這件事變紅，之後 17 分鐘都在補測試。審了 3 次，每次都找到新的做錯方式：先是提示自己消失、位置不對，再來是淡出、字變透明，越來越少見，多半只是長相。第 4 次停下來問使用者要不要再補，這是技術問題，使用者判斷不了。
- 位置：`skills/review-bindings/rules/review.md`「算問題的」，想得出產品怎麼做錯就算，沒寫到哪裡為止。`skills/build-product/SKILL.md`「處理要改的」第 3 步，第 4 次就問使用者。
- 修法：改成審綁定，只看 `decisions.md`「驗證關卡」列的那幾件，不再想產品還會怎麼做錯。補過之後再審，只看上次找到的改好了沒。

### F38 測試拍的手機照片，左下角被 Next.js 開發模式的圓鈕蓋住

- 問題：web 的測試跑的是 `next dev`，每個畫面的左下角都有一個「N」圓鈕。2026-12-29 修好的提示浮在視窗底部，手機寬度的照片上，提示的第一個字被它蓋住，要靠 AI 自己認出那不是產品的東西。
- 位置：`stacks/web/nextjs/skeleton/next.config.ts`。
- 修法：加 `devIndicators: false`，編譯和執行的錯誤還是會顯示。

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

# 發現的問題

實際跑過或審查時發現、還沒修的問題，照 `plan.md` 要修它的那一項分組。

- 修完就刪掉那一個。編號不重用，所以會跳號。
- 決定不修的移到最後一節，寫一句說明，之後不再提。

## 把模板做好時修

### F55 網頁直接呼叫 API 時，失敗了沒有人知道

- 問題：契約產生的函式失敗時不丟例外，只放在回傳的 `error`。沒看它的話，畫面當作成功。經過 TanStack Query 的不會這樣。
- 位置：`stacks/web/nextjs/skeleton/lib/api.ts`。
- 修法：做「錯誤解析」時一起定。

### F81 契約 lint 放行 stack 做不到的寫法

- 問題：lint 只列出不准的寫法，沒列到的都通過，到執行時才出錯。2027-01-01 實際送請求：

  | 契約寫法 | 結果 |
  | --- | --- |
  | 整數的 `enum` | .NET 連合法的值也回 400 |
  | 請求用 `allOf` 合併物件 | Hono 默默丟掉契約沒有的欄位，回 201；.NET 回 400 |
  | `multipleOf`、`uniqueItems` | 兩個 core 都沒檢查 |
  | 請求的欄位寫 `readOnly` | .NET 收下，Hono 拒絕 |
  | 回應整個是 `oneOf` | .NET 不產生那個型別，架構測試卻要求用它 |

- 位置：`stacks/shared/contract/skeleton/redocly.yaml`、`tools/contract-rules.ts`。實機驗證用的契約（`scripts/probe/`）沒有這些寫法，所以一直是綠的。
- 修法：lint 改成只准兩個 core 都做得到的寫法，其他都擋。`allOf` 只准用在可以是 null 的單一 `$ref`；回應和請求一樣，不准 `oneOf`、`anyOf` 和 map，只有模板自己的 `ProblemDetails.errors` 例外；header、cookie 參數和請求 body 的 `default` 也不准；`enum` 只准文字。每一種都在 `scripts/bad-code/contract/bad-contract.yaml` 加一個寫錯的例子，准的寫法都放進 `scripts/probe/` 的契約。`techstack.template.md` 跟著改。

### F82 Hono 的回應用 `allOf`、`oneOf` 或 map 時，正常的資料也回 500

- 問題：送出回應前只會處理物件和陣列，這三種裡面有時間或 null 就丟例外。2027-01-01 三種都重現。
- 位置：`stacks/core/hono/skeleton/src/infrastructure/http/respond.ts` 的 `fit`。
- 修法：F81 修好後，契約就寫不出這三種，`fit` 不用改。修完確認可以是 null 的引用仍然正常。

### F83 Hono 遇到一筆不合新限制的舊資料，整頁列表回 500

- 問題：送出回應時也檢查長度和範圍。標題上限改短後還留著舊的長標題，讀到它的那一頁就打不開。2027-01-01 重現；.NET 讀程式看是不檢查。第二輪試跑要把標題上限改短，會碰到。
- 位置：`respond.ts` 的 `schema.parse`。
- 修法：回應只挑契約有的欄位、轉格式，不檢查長度、範圍和 pattern。只有選填的欄位可以沒有值，必填的沒有值照樣丟例外，不能無聲消失。也要確認 web 收到這種資料時照樣顯示。

### F84 Hono 的 route 用錯別的操作的契約，靜態檢查抓不到

- 問題：只比對方法和路徑，沒看 route 用的 schema 和狀態碼是不是那個操作的，要等驗收的例子剛好踩到才會紅。2027-01-01 重現。.NET 有 `EndpointContractTests` 檢查。
- 位置：`stacks/core/hono/skeleton/tests/support/contract-routes.ts`。
- 修法：從契約產生每個操作的對照表（方法、路徑、schema、成功的狀態碼），route 只指定 `operationId`，由同一個函式一次掛上方法、路徑、輸入檢查和回應，漏寫檢查也就不可能。在 `scripts/bad-code/` 加一個寫錯的例子。

### F85 列表沒有分頁參數，契約 lint 沒擋

- 問題：GET 回 `{ items, total }` 卻沒有 `limit`、`offset`，lint 通過，只擋得住直接回陣列的。`techstack.template.md` 寫這由契約 lint 檢查。2027-01-01 重現。
- 位置：`contract-rules.ts` 的 `pagingProblems`。
- 修法：GET 的回應剛好只有 `items` 和 `total` 兩個欄位時，當成列表檢查。多了別的欄位的不算，不然會誤擋 `{ id, items, total }` 這種訂單明細。

### F86 PUT 沒帶 `version`，契約 lint 沒擋

- 問題：lint 通過（2027-01-01 重現）。兩個人同時改時，後存的可能蓋掉先存的，這個後果還沒試過。
- 位置：`contract-rules.ts`。
- 修法：PUT 的 body 一定要有必填的 `version`，也要寫 409；真的不需要的要在契約標明，標法寫進 `techstack.template.md`。

### F87 漏寫 `x-messages` 沒人擋，使用者看到看不懂的字

- 問題：`skills/design-api/rules/api.md` 要求每個限制都寫提示，但沒有檢查。漏寫時 Hono 回「預期為 object，但收到 undefined」這種字（2027-01-01 重現），web 照原樣顯示。物件欄位不准寫 `x-messages`，必填的物件沒送時一定是這種字。
- 位置：`stacks/shared/contract/skeleton/packages/contracts/openapi-ts.config.ts`、`contract-rules.ts` 的 `messageProblems`。
- 修法：沒寫提示的，從契約產生程式時給一句白話的預設提示，物件也要有。不強制每個限制都寫；lint 最多要求使用者會填的欄位寫 `required` 的提示。

F89 到 F102 是審查通用測試碼時找到的，2027-01-01 記下，檔案都在 `stacks/shared/acceptance/skeleton/packages/acceptance/src/`。審查時用假的 core 和網頁，加真的 PostgreSQL 和 Chromium 重現，沒有用完整的產品專案跑。每修一個，在 `scripts/acceptance/` 加一個故意做錯、一定要紅的例子；會誤紅的加一個做對、要綠的例子。

### F89 `Then` 的人還沒開過瀏覽器，就默默改看上一個人的畫面（假綠）

- 問題：「小美也看得到」其實只驗到小明的畫面。
- 位置：`browser.ts` 的 `prepare`、`check`、`present`。
- 修法：句子寫了 `{who}`，而那個人還沒有畫面時，執行前就報錯，要綁定寫 `do: [{ open: 網址 }]`。沒寫 `{who}` 的才沿用上一個人。

### F90 綁定說會新增、刪除、修改的，沒有發生也算過（假綠）

- 問題：綁定寫 `changes: [+items]`，產品回 201 卻沒存，`Then` 只驗回應時是綠的。
- 位置：`database.ts` 的 `checkChanges`。
- 修法：照 `decisions.md`「驗證關卡」，成功的例子裡說到的每一個都要真的發生。改前改後的值可能本來就一樣的，在後面加問號：`表[欄=值].欄?`。`skills/write-bindings/rules/bindings.md` 一起改。

### F91 每一端都 `skip`，那一句就沒有人驗，也算過（假綠）

- 問題：一句 `Then` 每一端都 `skip`、也沒有 `data` 時算過；`When` 每一端都 `skip` 時整個例子不跑。
- 位置：`precheck.ts` 的 `stepProblems`。
- 修法：`When` 至少一端要做，`Then` 至少一端或 `data` 要驗，不然執行前就報錯。

### F92 `within` 加 `notSee`，那一列不存在也算過（假綠）

- 問題：那一列根本不在，就什麼都看不到，換成錯的值再檢查也跳過。
- 位置：`browser.ts` 的 `lookFor`、`present`。
- 修法：寫了 `within` 就先要求那一列存在。整列消失用不帶 `within` 的 `notSee`。

### F93 時間逐字比對，同一份綁定不可能兩個 core 都過（誤紅）

- 問題：同一個時刻，Hono 回 `…00.000Z`，.NET 回 `…00Z`。綁定也沒辦法寫業務時區的時間，只有 `clock` 會轉。
- 位置：`database.ts` 的 `has` 和時間的讀法。
- 修法：資料庫型別或契約格式是時間的，轉成同一時刻再比。值加一種業務時區的時間 `local(2026-03-10 18:00)`，和 `clock` 共用轉換。`bindings.md` 寫明。

### F94 單選、勾選框和開關的值讀錯（誤紅）

- 問題：單選讀到全部選項連在一起的字，勾選框和開關讀到空字串。
- 位置：`browser.ts` 的 `value`。
- 修法：看 `aria-checked`；單選取被選那一個的無障礙名稱。實機驗證的樣本加單選欄位。

### F95 有分頁就數錯清單，名稱只比一部分（誤紅，也可能假綠）

- 問題：`main` 裡每個 `li`、`tr`、`article` 都算一列，模板的分頁元件用 `li`，所以有分頁就紅。「買牛奶 2 瓶」也算「買牛奶」。
- 位置：`browser.ts` 的 `ROW`、`list`。
- 修法：不算 `nav` 裡的；有兩個以上的清單時，綁定用清單的無障礙名稱指定；名稱要等於那一列裡某一段完整的文字。

### F96 雛形和成品的按鈕、欄位對不起來（誤紅）

- 問題：「全部（3）」對「全部（1）」、勾選框對開關、數字欄位對文字框，都當成少了。
- 位置：`browser.ts` 的 `controlsOf`。
- 修法：名稱裡的數字也當成資料拿掉；輸入類算同一種，勾選框和開關算同一種。現在只比 `index.html` 剛打開的樣子，完成報告不能寫成全部比過。

### F97 `Then` 的檢查值寫另一筆資料時，拿字串本身去比（誤紅）

- 問題：`items[name=甲].id` 沒有換成那一筆的值。
- 位置：`api.ts`、`browser.ts` 的檢查；`precheck.ts` 也沒檢查這些值，還漏了 `request.query`。
- 修法：檢查前統一換成值，執行前也檢查這些值寫得對不對。

### F98 不同資料的同名列舉，自動補的值互相蓋掉

- 問題：`Order.status` 和 `Payment.status` 只用欄位名分，補到的可能是另一張表的值。
- 位置：`sources.ts` 的 `firstChoice`。
- 修法：同名的列舉不只一種、綁定又沒寫明時，執行前要求寫明。可以是 null 的欄位照樣自動補值，`bindings.md` 寫明：有值就代表一種狀態的欄位（例如 `returned_at`）要寫 null。

### F99 「同時送出」可能白等 10 秒

- 問題：在同一個交易裡重複查 `pg_stat_activity`，看不到之後才開的連線。
- 位置：`database.ts` 的 `together`。
- 修法：每次查之前先跑 `pg_stat_clear_snapshot()`。

### F100 畫面上有一般公告，成功的例子也會紅

- 問題：成功時有任何 `role="alert"` 就紅，而模板的 `Alert` 不管哪種樣式都是 `role="alert"`。
- 位置：`browser.ts` 的 `checkOutcome`、`stacks/web/nextjs/skeleton/components/ui/alert.tsx`。
- 修法：只有錯誤樣式用 `alert`，其他的用 `status`。

### F101 不同 `Rule` 下同標題的例子，名稱一樣

- 問題：`just accept-red` 可能漏報，截圖也互相蓋掉。
- 位置：`features.ts`、`cli.ts`。
- 修法：名稱加上規則的標題，`green` 的寫法跟著改。

### F102 stack 規範裡設定時間的說明過時了

- 問題：`nextjs-web.md` 說 web 的測試調不到 core 的時鐘，`hono-api.md`、`dotnet-api.md` 叫人用「現在時間是」，那只剩基線在用。
- 修法：改成功能的測試用綁定的 `clock`。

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

## 決定不修

- 時間的小數，Hono 只留到毫秒，.NET 留到微秒。影響很小；照契約限制位數的話，.NET 自己的回應（6 位小數）會不合契約。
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
- 名稱只有一個 U+0085（控制字元）時，Hono 收下，.NET 當成空白拒絕。使用者打不出這個字元。
- 網址參數的名稱，.NET 不分大小寫，Hono 分。照契約寫的請求，兩邊都一樣。
- 沒登入又送錯 Content-Type 時，.NET 回 415，Hono 回 401。ASP.NET Core 選路由時就先看 Content-Type，兩邊都沒有執行到功能。

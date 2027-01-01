# 發現的問題

實際跑過或審查時發現、還沒修的問題，照 `plan.md` 要修它的那一項分組。

- 修完就刪掉那一個。編號不重用，所以會跳號。
- 決定不修的移到最後一節，寫一句說明，之後不再提。

## 把模板做好時修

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

F98 到 F102 是審查通用測試碼時找到的，2027-01-01 記下，檔案都在 `stacks/shared/acceptance/skeleton/packages/acceptance/src/`。審查時用假的 core 和網頁，加真的 PostgreSQL 和 Chromium 重現，沒有用完整的產品專案跑。每修一個，在 `scripts/acceptance/` 加一個故意做錯、一定要紅的例子；會誤紅的加一個做對、要綠的例子。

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

F103 到 F112 是 2027-01-02 第三次審查找到的，用產生的 Hono 和 .NET 專案加真的 PostgreSQL 重現，沒重現的寫在那一項。檔案沒寫全的都在 `stacks/shared/acceptance/skeleton/packages/acceptance/src/`。每修一個，加一個會紅（或要綠）的例子。

### F103 專案名稱太短或太長，Hono 專案一建好 lint 就紅

- 問題：名稱 11 個字以內時，Biome 要把 `DATABASE_URL` 併成一行；約 49 個字以上時，`validate.ts` 的 import 超過一行。`new-project` 的驗證因此不過。實機驗證的名稱剛好 13 個字，所以一直是綠的。
- 位置：`stacks/core/hono/skeleton/tests/support/hooks.ts`、`src/infrastructure/http/validate.ts`。
- 修法：資料庫名稱獨立一行；太長的名稱由 `deriveNames` 擋；加一個測試，用很短和最長的名稱產生骨架檢查排版。

### F104 `When`、`Then` 的表格沒有人讀，寫了也不會驗

- 問題：只有 `Given` 的 `data` 會用到表格。`Then` 的表格寫不存在的資料，照樣通過；綁定用 `{欄名}` 則報「句子裡沒有」。
- 位置：`plan.ts` 的 `stepOf`、`planOf`。
- 修法：三種句子都能用表格的欄，`Then` 一列一列驗；同一句話可以分別寫 `Given` 和 `Then` 的綁定；沒用到的欄和多行文字（DocString），執行前報錯。`bindings.md`、`checks.md` 一起改。

### F105 「同時送出」有一個請求出錯，測試程式直接中斷

- 問題：請求在還沒有人接錯誤時就失敗，Node 整個結束：沒有報告，`core` 的程序和測試資料庫都留著。
- 位置：`database.ts` 的 `together`，和 F99 同一個函式。
- 修法：每個請求的錯誤都先接住，放開鎖之後才丟出第一個。

### F106 被拒絕的原因不對，測試也通過

- 問題：`rejected` 只驗 `status: 400` 就過，例如要測名稱太長，其實是漏了必填欄位。
- 位置：`precheck.ts`。
- 修法：執行前檢查，400 一定要寫 `field`，其他狀態碼要寫 `response.detail`，或寫明為什麼沒有原文可以驗。

### F107 列表不理 `limit`、`offset`，測試也通過

- 問題：每次都全部讀出又全部回時，「多讀回幾筆」相減是 0。
- 位置：`api.ts` 的 `checkGrowth`。
- 修法：`limit=1` 那次直接驗最多 1 筆，再用 `offset=1` 驗拿到的是下一筆。

### F108 .NET 收下 Hono 不收的時間

- 問題：.NET 收下 `2026-01-01T24:00:00Z`（存成隔天）和 `00:00:00.Z`，Hono 回 400。
- 位置：`stacks/core/dotnet/skeleton/Api/Infrastructure/Http/ContractTime.cs`。
- 修法：解析前先用和 `openapi-ts.config.ts` 的 `STORABLE` 一樣的格式檢查，小時限 00 到 23。

### F109 數字太小或太大，Hono 說錯原因

- 問題：契約寫了 `type` 的提示、沒寫 `minimum` 的時，`quantity: -1` 回「數量要是整數」。
- 位置：`openapi-ts.config.ts` 的 `noValue`，和 F87 一起修。

### F110 `Given` 可以寫呼叫 API，被拒絕也沒人知道

- 問題：定案是 `Given` 直接把資料放進資料庫，`bindings.ts` 卻收 `core: { call }`，而且不驗有沒有成功。
- 修法：`Given` 不收 `core` 的呼叫。

### F111 只改到明細時，主檔的 `version`、`updated_at` 會誤紅

- 問題：測試說「例子沒說會改到」，`bindings.md` 卻說這兩欄不用寫。讀程式判斷的，沒有重現。
- 位置：`database.ts` 的 `checkChanges`。
- 修法：例子說會動到的那一筆，它的主檔也可以變這兩欄。

### F112 契約元件的名稱撞到操作的名稱，那個操作的檢查會被換掉

- 問題：元件取名 `<operationId>Body`、`<operationId>Response` 這類時，產生的檢查會拿錯。
- 位置：`stacks/shared/contract/skeleton/packages/contracts/operations.ts`。
- 修法：契約 lint 擋撞名。

## 第二輪試跑前修

### F77 `/build-product` 途中停下來問太多次

- 問題：2027-01-01 用一個小功能（新增待辦，6 條規則）試跑，停了 9 次，直到使用者說「你決定」。目標是最多 2 次（`plan.md`「第二輪試跑」）。
  - 裝套件 2 次（F21）。
  - 確認新的資料表 1 次：設計好的停法。
  - 標題前後有空白時怎麼算 100 字：審綁定才問，設計 API 時就看得出來。
  - 很少碰到的畫面狀況 3 題：還沒存好就打下一筆、日期只填一半、存好後那一半日期清不清掉。都是網頁寫完、重構時才發現的，第三題是回答第二題引出來的。每一題都要回到設計重跑一遍。前兩題現在由模板的表單決定：送出時打的字會留著，日期填一半會提示「請填完整」。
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

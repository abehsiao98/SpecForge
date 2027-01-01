# 發現的問題

實際跑過或審查時發現、還沒修的問題，照 `plan.md` 要修它的那一項分組。

- 修完就刪掉那一個。編號不重用，所以會跳號。
- 決定不修的移到最後一節，寫一句說明，之後不再提。

## 把模板做好時修

### F55 網頁直接呼叫 API 時，失敗了沒有人知道

- 問題：契約產生的函式失敗時不丟例外，只放在回傳的 `error`。沒看它的話，畫面當作成功。經過 TanStack Query 的不會這樣。
- 位置：`stacks/web/nextjs/skeleton/lib/api.ts`。
- 修法：做「錯誤解析」時一起定。

### F80 Docker 的時鐘往回跳時，.NET 的測試整批失敗

- 問題：2027-01-01 實機驗證碰到 2 次，26 題基線測試等一分鐘後全部失敗，訊息是 `No such container`。重跑就過。
- 原因：Testcontainers 的清理容器（Ryuk）起來了沒，是看它在「建立時間」之後印的紀錄。Docker 的時鐘在建立和啟動之間往回跳，「已啟動」那一行就被漏掉。看過 4.17.0（最新版）的原始碼和 `docker events`，其中一次的啟動時間比建立早 1 秒。
- 位置：`stacks/core/dotnet/skeleton/Tests/Hooks/ContainerHooks.cs`。Hono 也用 Testcontainers，還沒碰到過。
- 修法：做「更新技術」動到測試專案時一起修：基線測試改用專案自己的 `db-test` 容器，不再靠 Testcontainers 啟動，「突變測試」要的共用一個容器也就做好了。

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
- 修法：lint 改成只准兩個 core 都做得到的寫法，其他都擋。`allOf` 只准用在可以是 null 的單一 `$ref`；回應和請求一樣，不准 `oneOf`、`anyOf` 和 map；`enum` 只准文字。每一種都在 `scripts/bad-code/contract/bad-contract.yaml` 加一個寫錯的例子，准的寫法都放進 `scripts/probe/` 的契約。`techstack.template.md` 跟著改。

### F82 Hono 的回應用 `allOf`、`oneOf` 或 map 時，正常的資料也回 500

- 問題：送出回應前只會處理物件和陣列，這三種裡面有時間或 null 就丟例外。2027-01-01 三種都重現。
- 位置：`stacks/core/hono/skeleton/src/infrastructure/http/respond.ts` 的 `fit`。
- 修法：F81 修好後，契約就寫不出這三種，`fit` 不用改。修完確認可以是 null 的引用仍然正常。

### F83 Hono 遇到一筆不合新限制的舊資料，整頁列表回 500

- 問題：送出回應時也檢查長度和範圍。標題上限改短後還留著舊的長標題，讀到它的那一頁就打不開。2027-01-01 重現；.NET 讀程式看是不檢查。第二輪試跑要把標題上限改短，會碰到。
- 位置：`respond.ts` 的 `schema.parse`。
- 修法：回應只挑契約有的欄位、轉格式，不檢查長度、範圍和 pattern。也要確認 web 收到這種資料時照樣顯示。

### F84 Hono 的 route 用錯別的操作的契約，靜態檢查抓不到

- 問題：只比對方法和路徑，沒看 route 用的 schema 和狀態碼是不是那個操作的，要等驗收的例子剛好踩到才會紅。2027-01-01 重現。.NET 有 `EndpointContractTests` 檢查。
- 位置：`stacks/core/hono/skeleton/tests/support/contract-routes.ts`。
- 修法：從契約產生每個操作的對照表（方法、路徑、schema、成功的狀態碼），route 只指定 `operationId`，`validate` 和 `respond` 都從表裡拿。在 `scripts/bad-code/` 加一個寫錯的例子。

### F85 列表沒有分頁參數，契約 lint 沒擋

- 問題：GET 回 `{ items, total }` 卻沒有 `limit`、`offset`，lint 通過，只擋得住直接回陣列的。`techstack.template.md` 寫這由契約 lint 檢查。2027-01-01 重現。
- 位置：`contract-rules.ts` 的 `pagingProblems`。
- 修法：回應有 `items` 和 `total` 就當成列表檢查。

### F86 PUT 沒帶 `version`，契約 lint 沒擋

- 問題：lint 通過（2027-01-01 重現）。兩個人同時改時，後存的可能蓋掉先存的，這個後果還沒試過。
- 位置：`contract-rules.ts`。
- 修法：PUT 的 body 一定要有必填的 `version`，也要寫 409；真的不需要的要在契約標明。

### F87 漏寫 `x-messages` 沒人擋，使用者看到看不懂的字

- 問題：`skills/design-api/rules/api.md` 要求每個限制都寫提示，但沒有檢查。漏寫時 Hono 回「預期為 object，但收到 undefined」這種字（2027-01-01 重現），web 照原樣顯示。物件欄位不准寫 `x-messages`，必填的物件沒送時一定是這種字。
- 位置：`contract-rules.ts` 的 `messageProblems`、`stacks/core/hono/skeleton/src/infrastructure/http/validate.ts`。
- 修法：lint 要求請求的每個限制都有提示，Hono 內建的字也換成看得懂的。現在定的是「沒寫的用內建的文字」（`techstack.template.md`），所以改之前先問使用者。

### F88 時間的小數，Hono 只留到毫秒

- 問題：送 `.1234567Z`，Hono 變成 `.123Z`，.NET 留到微秒。2027-01-01 重現，影響很小。
- 修法：契約的時間最多收 3 位小數，兩個 core 都照著擋。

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
- 名稱只有一個 U+0085（控制字元）時，Hono 收下，.NET 當成空白拒絕。使用者打不出這個字元。
- 網址參數的名稱，.NET 不分大小寫，Hono 分。照契約寫的請求，兩邊都一樣。

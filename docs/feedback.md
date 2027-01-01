# 發現的問題

實際跑過或審查時發現、還沒修的問題，照 `plan.md` 要修它的那一項分組。

- 修完就刪掉那一個。編號不重用，所以會跳號。
- 決定不修的移到最後一節，寫一句說明，之後不再提。

## 把模板做好時修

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

### F80 Docker 的時鐘往回跳時，.NET 的測試整批失敗

- 問題：2027-01-01 實機驗證碰到 2 次，26 題基線測試等一分鐘後全部失敗，訊息是 `No such container`。重跑就過。
- 原因：Testcontainers 的清理容器（Ryuk）起來了沒，是看它在「建立時間」之後印的紀錄。Docker 的時鐘在建立和啟動之間往回跳，「已啟動」那一行就被漏掉。看過 4.17.0（最新版）的原始碼和 `docker events`，其中一次的啟動時間比建立早 1 秒。
- 位置：`stacks/core/dotnet/skeleton/Tests/Hooks/ContainerHooks.cs`。Hono 也用 Testcontainers，還沒碰到過。
- 修法：做「更新技術」動到測試專案時一起修：基線測試改用專案自己的 `db-test` 容器，不再靠 Testcontainers 啟動，「突變測試」要的共用一個容器也就做好了。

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
  - `dotnet-ef` 和 Docker 映像另外查。亂數測試的映像寫在 `scripts/probe/fuzz.ts`，不在 `stacks/`，現在的程式不會列出來。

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

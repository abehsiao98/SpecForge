# 計畫

現在做到哪、接下來做什麼、還有什麼沒決定。計畫只有這一份。

- 每次開工只讀「現在」和「順序」，做到哪一項再讀那一項的說明。有變更或新需求時才讀整份，找有沒有衝突。
- 做完一項，就刪掉它那一列和說明，剩下的重新編號，再更新「現在」。

## 現在

- 模板：core 的 .NET 和 Hono、web 的 Next.js 做好了，mobile 還沒做。實機驗證上次全部通過是 2026-12-20；`new-project.ts` 在 2026-12-28 改過，之後沒有通過的紀錄。
- `/discuss-requirements`、`/build-product`：第一輪試跑（2026-12-27）做到全綠。之後又改過 skill，測試在 2026-12-28 重跑，每一句都連過 3 次。「改需求」和「修成品」這兩條路，用現在的 skill 還沒試跑過。
- `new-project`、`upgrade-stacks`：2026-12-28 重寫過，使用者還沒實際用過。

## 順序

做完一項才做下一項。E、G、H 是使用者常用的代號。

| 順序 | 做什麼 | 誰做 | 做完的標準 |
| --- | --- | --- | --- |
| 1 | 實機驗證 | AI，在有 Docker 和 `just` 的電腦 | 兩個 core 都通過 |
| 2 | 改 skill | AI | 靜態檢查通過，受影響的每一句測試都連過 3 次 |
| 3 | `write-skill` 的問題一次問完 | AI | `write-skill/evals/` 的 `normal`、`merge`、`refactor` 都連過 3 次 |
| 4 | 第二輪試跑（E） | 使用者，在有 `C:\specforge-sandbox` 的那台電腦 | 發現的都記進 `feedback.md`，使用者選好要修哪些 |
| 5 | 驗證換技術 | AI，很吃額度，開始前先問使用者 | 同一份規格換另一個 core 重做，做到全綠 |
| 6 | 模板收尾（G） | AI | 每一件都通過實機驗證 |
| 7 | 更新技術（H） | AI，每一項由使用者決定 | 兩個 core 的實機驗證都通過 |
| 8 | mobile | AI | 符合 `docs/adding-a-stack.md` 的「合格條件」 |
| 9 | 重新設計 `stacks/` 的格式 | 先和使用者討論，再由 AI 做 | 兩個 core 的實機驗證都通過 |

為什麼這樣排：
- 模板收尾之前，每一項都不改 `stacks/`：試跑出問題時，才分得出是 skill 還是模板的錯。
- 更新技術排在模板收尾後面：收尾會加套件，一次更新完。
- 重新設計格式排最後，是使用者決定的。代價是模板收尾、更新技術和 mobile 加進 `stacks/` 的東西，到時要再搬一次。
- 部署沒有排進來：第一個系統要上線前才做（「待決定」）。

## 實機驗證

執行 `node scripts/real-run.ts`，兩個 core 都要通過。電腦上沒有 Docker 或 `just`，就先告訴使用者，不跳到下一項。

## 改 skill

使用者 2026-12-28 選的兩件：

- **修成品後，畫面再和雛形比**：`skills/build-product/rules/wrong-product.md`「要重做哪幾行」，規則沒做到的那一種，加上那個 feature 的畫面。現在只重做測試和那個 feature，畫面跑掉了不會有東西發現。
- **雛形的假資料要夠多**：`skills/draw-prototype/rules/prototype.md` 加一條，清單比一個畫面長，有字數上限的欄位有一筆剛好到上限。第一輪的雛形只有 5 筆，審的時候看不出清單很長時提示會跑到畫面外。

受影響的測試：`skills/build-product/evals/` 的 4 句，和 `skills/discuss-requirements/evals/` 裡會畫雛形的 `normal`、`next-round`、`revise`。

## `write-skill` 的問題一次問完

使用者 2026-12-28 選的：重構 skill 時，要問的事第一次就全部列出來，會改變流程的排前面，細節排後面。

- 要改的只有 `write-skill/rules/undecided.md`「怎麼問」的「順序」那一條。它現在寫「先問會改變流程的，都決定了才問細節」，AI 照著做會分兩次問，`refactor` 那句測試就不過（12 次碰到 1 次）。測試不用改。
- 改完跑格式檢查 `node write-skill/scripts/check.ts write-skill` 和靜態檢查，再跑那 3 句測試。

## 第二輪試跑（E）

第一輪用一份待辦清單從 `new-project` 做到全綠，`/build-product` 花了 158 分鐘，停下來問 4 次。成品在 `C:\specforge-sandbox`，使用者還沒操作過。第二輪試的是修成品、改需求和改過的 `new-project`。

使用者照著做：

1. 在 `C:\SpecForge` 執行 `git pull`，拿到改過的 skill。
2. 打開 Docker Desktop，等它顯示執行中。在 `C:\specforge-sandbox` 執行 `just dev`，打開成品，把完成報告「怎麼試」的每一條做一遍。
3. 開新的終端機，在 `C:\specforge-sandbox` 執行 `claude --plugin-dir C:\SpecForge --permission-mode auto --model sonnet`。不要接著用第一輪的對話，它讀的是舊的 skill。裝了 superpowers 就先停用，不然看不出 skill 是不是自己啟用。
4. 說成品哪裡不對，看它會不會自己找出原因並修好。想不到就說這一件：清單很長時，捲到下面勾選而被擋下，提示出現在清單最上面，眼前看不到。
5. 用第 3 步的指令再開一個新對話，說一個還沒想清楚的新功能，例如「我想讓待辦可以貼標籤，不要太多個」，不提 `/discuss-requirements`。
6. 審完之後開新對話，用 `/build-product` 做到全綠。大約 2 小時，很吃額度，在 5 小時額度剛重置時開始；做到一半停掉，就開新對話說「接著做」。
7. 建一個空的資料夾，在裡面用第 3 步的指令開 Claude Code，打 `/new-project`。大約十幾分鐘，試完資料夾可以刪。
8. 照 `write-skill/rules/trial.md` 的每一條回報。

要看的：

- 停下來幾次、值不值得問：`/build-product` 開工後最多 2 次。使用者說停之前，AI 有沒有替使用者決定。
- 第一輪的問題有沒有再出現：定過的規則又列一次、做完的事又做一次、用電腦上沒有的 Python、等一定會紅的題目等很久、篩選由畫面自己做、操作失敗的提示看不到。
- 是不是只改到受影響的地方，原本的測試有沒有都還是綠的，新欄位的限制有沒有真的檢查到（F9）。
- 規格、程式和測試有沒有互相矛盾。出現一次，就加一個檢查一致性的 skill（使用者選了先不加）。
- `new-project` 的問題看不看得懂，建好的訊息夠不夠用。
- 跑完由 AI 讀那幾次對話的紀錄：在哪一步重讀、猜測或走回頭路，讀了哪些沒用到的檔案。

## 驗證換技術

證明規格夠當設計圖：同一份規格換一套技術，也做得出一樣的產品（`decisions.md`「架構與技術」）。

1. `/build-product` 現在只做這一輪改到的，先替它加上「照整份規格重做」的流程。
2. 建一個 core 選另一種的新專案（試跑用 .NET 就選 Hono），放進第二輪做完的規格，跑 `/build-product` 做到全綠。
3. 規格缺了什麼就補。

## 模板收尾（G）

每一件都照這樣做：改 `stacks/` → 靜態檢查和實機驗證通過 → 派 subagent 審查 → commit、push。照這個順序：

1. F1、F2：先把修法列給使用者選。
2. F3：單獨改、單獨審。
3. F9、F12、F22：.NET 的檢查和錯誤訊息。
4. F5、F8、F20、F21、F31：web 的測試太慢、太常停，和暫存的檔案。
5. 登入預留：照 `decisions.md`「架構與技術」的登入，只做 core 的部分。.NET 加 `Microsoft.AspNetCore.Authentication.JwtBearer`。endpoint 若預設要登入，實機驗證送的請求也要帶測試用的 token。`stacks/` 裡寫著 no auth 的 4 個檔案，一起改成只預留驗 token、還沒有登入，`/discuss-requirements` 才會繼續把登入當成缺的技術。`techstack.template.md` 的 BFF 那一行也只留 web。
6. web 的固定做法（見「web 的固定做法」）：加 `@tanstack/react-form`。要用到登入的 401／403，所以排最後。

登入預留和 web 的固定做法要加的套件，使用者同意了；做的時候發現用不到就不加，並告訴使用者。

### web 的固定做法

- **錯誤頁和載入中**：`error.tsx`、`global-error.tsx`、`not-found.tsx` 和共用的載入中畫面。錯誤畫面顯示錯誤編號：core 回的錯用 `traceId`，web 自己的錯用 Next 的 `digest`，連不上 core 時沒有編號。web 的測試遇到未處理的例外或 hydration 錯誤，直接算失敗。web 的基線加一條「連不上 core 時看得到提示」：用 Playwright 讓瀏覽器斷線，不假造 core 的回應。
- **取資料一律經 TanStack Query**，設定由 hey-api 從契約產生。
  - 不用登入就看得到的頁面：伺服器先取一次，HTML 帶著內容送出，再由瀏覽器接手。之後做 SEO，只要由 `/build-product` 補各頁的 `title`、描述和 `sitemap`。
  - 伺服器先取的頁面一律在請求時才產生（Next 的 `connection()`），`next build` 才不會去打 core。取到 404 就回真的 404 頁；其他失敗由瀏覽器再取一次，因為 Next 在正式環境會藏起伺服器端的錯誤細節。
  - 只有查詢會重試，而且只在 5xx 和斷線時。新增、修改、刪除不自動重送：可能已經寫進資料庫。
  - 讓快取失效用產生的 key 函式、不帶參數，一次清掉所有分頁和篩選。lint 擋手寫的 `queryKey`。
- **列表頁**：分頁和篩選放在網址，伺服器讀得到，按上一頁也回得去。附共用的分頁元件，照 `techstack.md` 的分頁格式。
- **`just check` 加上 `next build`**：有些錯只有正式建置才會出現，例如讀網址參數的元件沒包 Suspense。輸出放自己的目錄，不和 `just dev`、測試互搶。
- **呼叫後端只有一條路**：lint 擋 Server Actions 和 route handler，也刪掉 `nextjs-web.md` 裡兩處 Route Handler 的規定。
- **錯誤解析**：ProblemDetails 轉成固定的種類：欄位錯誤、401、403、404、409、429、5xx 或斷線。有 `errors` 就是欄位錯誤，不管是 400 還是 409。畫面的文字一律用 core 給的 `detail`，斷線時用固定的字。401／403 先有固定的出口，之後做登入只改那一處。
- **表單**：用 TanStack Form，它直接接受 Zod schema，欄位路徑也和錯誤的 key 一樣。
  - 送出前去掉前後空白，再用契約產生的 Zod schema 檢查；去掉後是空的選填欄位不送。送出中停用按鈕。Zod 用內建的繁中訊息（`zhTW`）。
  - 欄位錯誤顯示在那個欄位；其他錯誤顯示在表單上一個共用的位置，附錯誤編號。
  - 更新時帶著讀到的 `version` 送出，成功後用回應的整筆重設表單，連存兩次才不會撞到自己。
- **時間**：共用元件用業務時區和 `zh-TW` 顯示，兩個都寫死。跟著瀏覽器或伺服器的話，兩邊印出的時間不同，React 會報 hydration 錯誤，而且部署後才壞。只有日期的值維持字串、不換算。也提供依業務時區算的「今天」，和把輸入的時間轉成 UTC 的函式。
- **資安**：web 的基線加一條「首頁的回應帶有資安標頭」，現在沒有測試。lint 擋 `dangerouslySetInnerHTML`，shadcn 產生的元件除外。

## 更新技術（H）

第一次用 `.claude/skills/upgrade-stacks/`：

1. 先修它自己的 F26、F27。
2. 處理 F6。
3. 看兩個先不升的能不能升了：TypeScript 7 要等 typescript-eslint 支援，到時一次升，不同時裝兩版；.NET 11 要整個 .NET stack 一起換。

## mobile

- 照 `docs/adding-a-stack.md` 加 Expo／React Native。先選測試工具（「待決定」）。
- 自動測試要模擬器，真的手機由使用者手動試。
- `new-project` 加一題「要哪幾個前端」，可以複選。現在是每一端都建出來。
- `new-project` 現在檢查每一個 stack 的工具，沒選到的也要裝。加了 mobile，只做網頁的人也得裝手機的工具，所以先問使用者要不要改成只檢查選到的。

## 重新設計 `stacks/` 的格式

使用者要的是：照固定的格式填，就能新增一種技術（原文在 `intent.md`「技術只是照設計圖實作」）。格式長什麼樣子還沒討論，先和使用者談。這一項只換 `stacks/` 的寫法，產品專案拿到的東西不變；`docs/adding-a-stack.md` 跟著重寫。

產品專案自己的規範要不要換地方放（「待決定」），這時一起決定。

## 待決定

| 要決定什麼 | 現在 | 什麼時候決定 |
| --- | --- | --- |
| 怎麼抓假綠 | 只有兩道：新寫的題目要先紅，另一個 Claude 讀過測試。程式變綠之後，沒有實際證明產品做錯時測試會紅；稽核腳本也只比規則的標題，例子漏掉或數字寫錯，要靠讀的才看得出來。使用者可能用基因演算法做。另一種做法是例子的標題也讓腳本比：抓得到整個漏掉的，抓不到數字寫錯 | 使用者提出時 |
| 驗收 Gherkin 要不要長期保留、能執行 | 留在每一輪的資料夾，做完不再維護 | 第二輪試跑後 |
| 程式要不要另外派 AI 審 | 不做，由寫程式的同一個 Claude 整理，可能有盲點。第一輪的程式看不出需要 | 第二輪試跑後 |
| skill 要不要各自限制工具、換便宜的模型 | 只有 `review-tests` 限制只能讀檔案。第一輪 8 個被叫的 skill 跑了 132 分鐘，95 分在等指令和等使用者同意，換模型不會快多少 | 第二輪試跑後 |
| 產品專案自己的規範放哪裡 | `.claude/constitution/`：每個 skill 都要多一步去讀，沒有規範時也會讀到空的說明。改放 `.claude/rules/` 的話，Claude Code 會自動載入 | 重新設計 `stacks/` 的格式時 |
| mobile 用什麼測試工具 | 還沒選 | 做 mobile 時 |
| 真正的登入，和 mobile 要不要加 BFF | `decisions.md`「架構與技術」 | 第一個要登入的系統，或使用者提出時 |
| 建好的產品專案怎麼升級，或拿到後來加的技術 | 拿不到。可能的做法：照新版本改程式、跑 `just check`；或照換技術的方式，拿同一份規格重做 | 第一次真的需要時 |
| 怎麼發布 | 只用 `claude --plugin-dir`。走本機 marketplace 還是 git，還沒定 | 試跑都過、要正式使用時 |
| 部署 | 見「部署要一起定的」 | 第一個系統上線前 |

### 部署要一起定的

- CI 和 Dockerfile，映像要不要做漏洞掃描。
- 正式環境的 migration：現在只在開發環境自動套用，第一次上線時不會建立資料表。
- Hono core 在正式環境怎麼跑：現在的 `start` 是 Node 直接執行 TypeScript。
- 在 proxy 後面怎麼拿到真實的 IP 和追蹤編號（`security.md` §0）。拿到之後，限流改成依 IP 算：現在整台共用一個額度，一個人就能擋住所有人。web 伺服器先取資料時，也要把使用者的 IP 帶給 core。
- web 伺服器呼叫 core 的位址可能和瀏覽器的不同，現在共用 `NEXT_PUBLIC_API_BASE_URL`。
- TLS 和 HSTS、資料庫備份、log 送到哪裡、出錯時誰會知道。
- core 前面放連線池（例如 PgBouncer）的話，Hono 用連線參數送的 `statement_timeout` 預設會被拒絕，要改由資料庫角色或連線池設定。
- .NET 的映像要帶時區資料：Alpine 和 chiseled 映像預設沒有，缺了 core 會拒絕啟動。

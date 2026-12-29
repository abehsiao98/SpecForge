# 計畫

現在做到哪、接下來做什麼、還有什麼沒決定。計畫只有這一份。

- 每次開工只讀「現在」和「順序」，做到哪一項再讀那一項的說明。有變更或新需求時才讀整份，找有沒有衝突。
- 做完一項，就刪掉它那一列和說明，剩下的重新編號，再更新「現在」。

## 現在

- 模板：core 的 .NET 和 Hono、web 的 Next.js 做好了，mobile 還沒做。實機驗證上次全部通過是 2026-12-28。
- `/discuss-requirements`、`/build-product`：第一輪試跑（2026-12-27）做到全綠。之後又改過 skill，測試在 2026-12-28 重跑，每一句都連過 3 次。第二輪試跑：「修成品」2026-12-29 走完了，成品修好、檢查全過；「改需求」等「突變測試」做完再試。
- 測試的新做法 2026-12-29 定案，程式還沒開始改。
- `new-project`、`upgrade-stacks`：2026-12-28 重寫過，使用者還沒實際用過。

## 順序

做完一項才做下一項。E、G、H 是使用者常用的代號。

| 順序 | 做什麼 | 誰做 | 做完的標準 |
| --- | --- | --- | --- |
| 1 | 修 F36、F37、F39 | AI | 「修成品」的情況重放一次：不問畫面要改成怎樣，雛形改完馬上存成 commit，畫面不用改時不重跑測試；相關的測試每一句連過 3 次 |
| 2 | 通用測試 | AI，動手前先給使用者看計畫 | 兩個 core 的實機驗證都通過，故意做錯的例子都會紅；改到的 skill，測試每一句連過 3 次；用新的 skill 把一個 feature 做到全綠；舊做法都刪掉了 |
| 3 | 突變測試，先只做 `core` | AI，動手前先給使用者看計畫 | 兩個 core 的實機驗證都通過；改到的 skill，測試每一句連過 3 次；第一輪的需求用新做法重做到全綠 |
| 4 | 第二輪試跑（E） | 使用者，在有 `C:\specforge-trial` 的那台電腦 | 發現的都記進 `feedback.md`，使用者選好要修哪些 |
| 5 | 驗證換技術 | AI，很吃額度，開始前先問使用者 | 同一份規格換另一個 core 重做，做到全綠 |
| 6 | 模板收尾（G） | AI | 每一件都通過實機驗證 |
| 7 | 更新技術（H） | AI，每一項由使用者決定 | 兩個 core 的實機驗證都通過 |
| 8 | mobile | AI | 符合 `docs/adding-a-stack.md` 的「合格條件」 |
| 9 | 重新設計 `stacks/` 的格式 | 先和使用者討論，再由 AI 做 | 兩個 core 的實機驗證都通過 |

為什麼這樣排：
- 通用測試和突變測試排在第二輪試跑和驗證換技術前面，是使用者決定的：試跑一次就試到最後的做法，換 core 時測試也不用重寫。代價是試跑出問題時，比較難分是 skill 還是新測試的錯。
- 通用測試和突變測試分成兩項：合在一起太大，做到一半 `main` 上的 skill 不能用。
- 模板收尾之前，只有「通用測試」和「突變測試」可以改 `stacks/`，每一步都照「模板收尾」每一件的做法驗證、審查：試跑和換技術出問題時，要找的地方才不會更多。
- 更新技術排在模板收尾後面：收尾會加套件，一次更新完。
- 重新設計格式排最後，是使用者決定的。代價是前面每一項加進 `stacks/` 的東西，到時都要再搬一次。
- 部署沒有排進來：第一個系統要上線前才做（「待決定」）。

## 第二輪試跑（E）

「修成品」試完了，還要試的是改需求和改過的 `new-project`。用的是「突變測試」最後重做好的 `C:\specforge-trial`。

使用者照著做：

1. 打開 Docker Desktop，等它顯示執行中。在 `C:\SpecForge` 執行 `git pull`，拿到改過的 skill。
2. 開新的 PowerShell 視窗（Windows 內建的），在 `C:\specforge-trial` 執行 `claude --plugin-dir C:\SpecForge --permission-mode auto --model sonnet --settings '{\"syncClaudeAiPlugins\":false,\"syncClaudeAiSkills\":false}'`。`--settings` 那一段讓帳號同步來的 plugin（例如 superpowers）這次不載入，不然看不出 skill 是不是自己啟用。
3. 說一個還沒想清楚的新功能，加上一條要改的舊規則，例如「我想讓待辦可以貼標籤，不要太多個，標題也改成最多 50 字」，不提 `/discuss-requirements`。
4. 審完之後開新對話，用 `/build-product` 做到全綠。大約 2 小時，很吃額度，在 5 小時額度剛重置時開始；做到一半停掉，就開新對話說「接著做」。
5. 建一個空的資料夾，在裡面用第 2 步的指令開 Claude Code，打 `/new-project`。大約十幾分鐘，試完資料夾可以刪。
6. 照 `write-skill/rules/trial.md` 的每一條回報。

要看的：

- 停下來幾次、值不值得問：`/build-product` 開工後最多 2 次。使用者說停之前，AI 有沒有替使用者決定。
- 第一輪的問題有沒有再出現：定過的規則又列一次、做完的事又做一次、用電腦上沒有的 Python、等一定會紅的題目等很久、篩選由畫面自己做、操作失敗的提示看不到。
- 改掉的規則，測試有沒有自己跟著變，不用另外改。這是做通用測試的原因。
- 標題上限改短之後，不合的舊例子有沒有在審的時候就列出來。
- 突變測試找到的是不是真的漏洞，多花了多久。web 要不要也做，看這個決定。
- 驗收 Gherkin 的句子變固定之後，還好不好讀。
- 是不是只改到受影響的地方，原本的測試有沒有都還是綠的，新欄位的限制有沒有真的檢查到（F9）。
- 雛形的清單現在至少 30 筆：審的時候好不好用，想看清單空的樣子要一筆一筆刪，會不會嫌麻煩。
- 規格、程式和測試有沒有互相矛盾。出現一次，就加一個檢查一致性的 skill（使用者選了先不加）。
- `new-project` 的問題看不看得懂，建好的訊息夠不夠用。
- 跑完由 AI 讀那幾次對話的紀錄：在哪一步重讀、猜測或走回頭路，讀了哪些沒用到的檔案。

## 通用測試

解決「功能改了，測試忘了改」：測試直接跑審過的 Gherkin，不用再替每個功能寫測試碼。要做成的樣子在 `decisions.md`「規格」、「skill」和「驗證關卡」。

現在的 skill 和模板還是舊做法：AI 替每一端各抄一份 Gherkin，用 `dsl.md` 寫說明，再逐句寫成測試碼；沒有 IR，也沒有突變測試。`write-bindings` 和 `review-bindings` 只先換了名字，做的事還是舊的。

先加新的，舊的留到全部換好才刪。使用者會在別台電腦 `git pull`，所以做到一半，`main` 上的 `/build-product` 也要能用。

1. **先試通**：IR 和直接跑驗收 Gherkin 都還沒試過。在暫存的專案，拿 `skills/build-product/evals/todo-project/` 的驗收 Gherkin，在 Hono 和 .NET 上跑。行不通就回頭和使用者談。
2. **寫計畫**，給使用者看過才動手。要定的有：
   - `bindings.yaml` 和 IR 的格式。缺的動作怎麼加：不用每次都問使用者，也不能放寬原本的檢查。
   - 使用者審過的和 AI 加的例子怎麼分，程式才比對得出審過的有沒有被改。規則改掉時，AI 加在它底下的例子怎麼處理。
   - 兩個 core 的通用測試碼還要不要經過 cucumber 和 Reqnroll。「突變測試」用的工具要接得上。
   - web 的測試能不能同時跑好幾題（F8）。
   - API 建不出來的舊資料怎麼準備，例如標題上限改短之前存的長標題。
   - 雛形和成品用的控制項不一樣時怎麼綁，例如日期和下拉選單。
   - 新加的例子一開始就是綠的怎麼辦，例如規則只有一端要改。
   - 通用測試碼本身有錯時怎麼處理：它是受保護的檔案，但使用者判斷不了。
3. **模板**：
   - 先修 F3，單獨改、單獨審。
   - 轉 IR 的程式一支，每個產品專案都用同一支；通用測試碼兩個 core 和 web 各一份。都列進 `protected`。
   - web 的通用測試碼還要做到：提示真的在畫面裡才算看到（F34）；遇到未處理的例外或 hydration 錯誤，直接算失敗；每個人各用一個瀏覽器；每一題結束時拍照（F38）。
   - `just` 加一個指令，只跑一端的一個 feature（F20）。也修 F5。
   - `.gitignore` 加上 IR 和 `skill-temp/`（F31）。
   - 資安基線和執行它的步驟不動。
4. **實機驗證**：`scripts/real-run.ts` 加上故意做錯的例子，每一個都要紅。
5. **skill**：全部改好才一次 commit。
   - 併入驗收 Gherkin 的腳本只有一支：`discuss-requirements` 給使用者審之前用它試併，`build-product` 開工時用它併入。
   - `build-product`：`templates/tasks.md` 的「Gherkin 和 DSL」改成「綁定」，每一端的「測試」和「審測試」合成一行「審綁定」。
   - `write-bindings`：改成寫綁定和加例子，不再抄 Gherkin，也不換例子。
   - `review-bindings`：改成只審綁定和 AI 加的例子（F35）。
   - `write-acceptance-rules`：找出這一輪的改變讓以前哪些例子不成立，那條規則照「原本：」的寫法重寫一份，只換例子。現在的規定寫「只有例子要換的不寫」，要改掉。
   - `write-acceptance-rules` 和 `shared-rules/gherkin.md`：意思一樣的事用同一種句子，每一端都綁得起來。
   - 樣本 `skills/build-product/evals/todo-project/` 轉成新格式，再重跑改到的 skill 的測試。
6. **走一遍**：在新建的產品專案，用新的 skill 把樣本的一個 feature 從綁定做到全綠，確定整條路是通的。整輪重做很吃額度，留到「突變測試」最後做一次就好。
7. **刪掉舊做法**：
   - `write-test-code`，和 `write-bindings` 的 `scripts/audit.ts`（改由轉 IR 的程式檢查）、`rules/dsl.md`、`templates/dsl.md`。
   - stack 規範裡教 AI 寫測試步驟的段落。`nextjs-web.md` 寫的「不攔截」也要改，因為試「連不上 core」要擋掉請求。
   - 用 `git grep -i "dsl\|write-test-"` 確定沒有留下舊說法。
8. **文件**：`docs/adding-a-stack.md` 加上合格條件，`CLAUDE.md` 的「程式在哪」和「驗證」跟著改。

2026-12-29 在暫存的專案試過，程式沒有留下：兩個 core 跑同一份 feature 和綁定，web 和 Expo 也共用一份，都做得到。那時還沒有 IR，每個 stack 各自解讀綁定，跑的也不是驗收 Gherkin。Reqnroll 只認得寫在程式裡的句子，要經過它的話，得先產生一個檔案放在 `obj/`，不然 `SuppressionTests` 會擋。

## 突變測試

解決「產品做錯了，測試還是綠的」：故意改壞程式的一小處，看測試會不會紅。要做成的樣子在 `decisions.md`「驗證關卡」。先只做 `core`，web 要不要做見「待決定」。

1. **寫計畫**，給使用者看過才動手。要定的有：時間上限，和時間不夠時先改壞哪些地方；由哪個 skill 判斷是不是真的漏洞；補的例子和綁定什麼時候審。
2. **模板**：`just` 加一個指令，對 `core` 的一個 feature 做突變測試。兩個 core 都有現成的工具。core 的測試每啟動一次就開一個新的 PostgreSQL 容器，突變測試會啟動很多次，要改成共用一個容器、每次各建一個資料庫。
3. **skill**：`write-product-code` 在 `core` 的每個 feature 整理完做突變測試，再重跑這個 skill 的測試。
4. **文件**：`docs/adding-a-stack.md` 的合格條件和 `CLAUDE.md` 的「驗證」跟著改。
5. **從頭做一次**：在有 `C:\specforge-sandbox` 的那台電腦建新的產品專案 `C:\specforge-trial`，core 和第一輪用同一種，放進第一輪審過的 `acceptance/` 和 `ui/`，跑 `/build-product` 做到全綠。`C:\specforge-sandbox` 是舊模板建的，新的 skill 在那裡不能用。記下花多久、停下來幾次，和第一輪的 158 分鐘、4 次比。使用者同意做了，不用再問；很吃額度，在 5 小時額度剛重置時開始。

2026-12-29 在暫存的專案試過，程式沒有留下。要用到的：

- 花的時間：小功能在 Hono 和 .NET 上各約 2 到 3 分鐘，大功能還沒量過。
- Hono：Stryker 10.3.0 的 cucumber 外掛不支援 cucumber 13，修正還沒合併（stryker-js 的 PR 6364）。先看出了沒；還沒有的話，把外掛裡的 `format: [href]` 改成 `format: [[href, '']]` 就能跑。
- .NET：`dotnet-stryker` 5.2.0 直接能用。

## 驗證換技術

證明規格夠當設計圖：同一份規格換一套技術，也做得出一樣的產品（`decisions.md`「架構與技術」）。

1. `/build-product` 現在只做這一輪改到的，先替它加上「照整份規格重做」的流程。
2. 建一個 core 選另一種的新專案（試跑用 .NET 就選 Hono），放進第二輪做完的規格，跑 `/build-product` 做到全綠。
3. 規格缺了什麼就補。

## 模板收尾（G）

每一件都照這樣做：改 `stacks/` → 靜態檢查和實機驗證通過 → 派 subagent 審查 → commit、push。照這個順序：

1. F1、F2：先把修法列給使用者選。
2. F9、F12、F22：.NET 的檢查和錯誤訊息。
3. F21：web 裝套件時太常停。
4. 登入預留：照 `decisions.md`「架構與技術」的登入，只做 core 的部分。.NET 加 `Microsoft.AspNetCore.Authentication.JwtBearer`。endpoint 若預設要登入，實機驗證和通用測試碼送的請求也要帶測試用的 token。`stacks/` 裡寫著 no auth 的 4 個檔案，一起改成只預留驗 token、還沒有登入，`/discuss-requirements` 才會繼續把登入當成缺的技術。`techstack.template.md` 的 BFF 那一行也只留 web。
5. web 的固定做法（見「web 的固定做法」）：加 `@tanstack/react-form`。要用到登入的 401／403，所以排最後。

登入預留和 web 的固定做法要加的套件，使用者同意了；做的時候發現用不到就不加，並告訴使用者。

### web 的固定做法

- **錯誤頁和載入中**：`error.tsx`、`global-error.tsx`、`not-found.tsx` 和共用的載入中畫面。錯誤畫面顯示錯誤編號：core 回的錯用 `traceId`，web 自己的錯用 Next 的 `digest`，連不上 core 時沒有編號。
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
| web 要不要做突變測試 | 先不做。沒有現成的工具，要自己寫，做法見「web 的突變測試」 | 第二輪試跑後，看 `core` 多花的時間和找到的漏洞 |
| 程式要不要另外派 AI 審 | 不做，由寫程式的同一個 Claude 整理，可能有盲點。第一輪的程式看不出需要 | 第二輪試跑後 |
| skill 要不要各自限制工具、換便宜的模型 | 只有 `review-bindings` 限制只能讀檔案。第一輪 8 個被叫的 skill 跑了 132 分鐘，95 分在等指令和等使用者同意，換模型不會快多少 | 第二輪試跑後 |
| 產品專案自己的規範放哪裡 | `.claude/constitution/`：每個 skill 都要多一步去讀，沒有規範時也會讀到空的說明。改放 `.claude/rules/` 的話，Claude Code 會自動載入 | 重新設計 `stacks/` 的格式時 |
| mobile 用什麼測試工具 | 還沒選。2026-12-29 試過 `jest-expo` 加 React Native Testing Library：不用模擬器，web 的 feature 和綁定檔直接能跑，突變測試也有官方工具，但只測到元件，沒測到裝在手機上的 App。環境變數要設 `EXPO_PUBLIC_USE_RN_FETCH=1`，測試才連得到 core | 做 mobile 時，和要不要模擬器（「mobile」）一起定 |
| 真正的登入，和 mobile 要不要加 BFF | `decisions.md`「架構與技術」 | 第一個要登入的系統，或使用者提出時 |
| 建好的產品專案怎麼升級，或拿到後來加的技術 | 拿不到。轉 IR 的程式和通用測試碼在建專案時就固定了，skill 卻跟著 plugin 更新：綁定的格式一改，舊專案就不能用新的 skill。可能的做法：照新版本改程式、跑 `just check`；或照換技術的方式，拿同一份規格重做 | 第一個真的系統開始做之前 |
| 怎麼發布 | 只用 `claude --plugin-dir`。走本機 marketplace 還是 git，還沒定 | 試跑都過、要正式使用時 |
| 部署 | 見「部署要一起定的」 | 第一個系統上線前 |

### web 的突變測試

決定要做才用到。2026-12-29 在暫存的專案試過，小功能約 3 到 4 分鐘，程式沒有留下。

- Stryker 不支援 Playwright。做法是用它的 `@stryker-mutator/instrumenter` 改寫元件，再用 `page.addInitScript` 設 `globalThis.__stryker__.activeMutant` 切換要弄壞哪一處，不用重新建置。
- 例子要在同一個程序裡跑：待辦清單的 31 個例子、弄壞 96 處，每一處都重開 Playwright 要 15 分鐘，同一個程序只要 2 分鐘。

### 部署要一起定的

- CI 和 Dockerfile，映像要不要做漏洞掃描。
- 正式環境的 migration：現在只在開發環境自動套用，第一次上線時不會建立資料表。
- Hono core 在正式環境怎麼跑：現在的 `start` 是 Node 直接執行 TypeScript。
- 在 proxy 後面怎麼拿到真實的 IP 和追蹤編號（`security.md` §0）。拿到之後，限流改成依 IP 算：現在整台共用一個額度，一個人就能擋住所有人。web 伺服器先取資料時，也要把使用者的 IP 帶給 core。
- web 伺服器呼叫 core 的位址可能和瀏覽器的不同，現在共用 `NEXT_PUBLIC_API_BASE_URL`。
- TLS 和 HSTS、資料庫備份、log 送到哪裡、出錯時誰會知道。
- core 前面放連線池（例如 PgBouncer）的話，Hono 用連線參數送的 `statement_timeout` 預設會被拒絕，要改由資料庫角色或連線池設定。
- .NET 的映像要帶時區資料：Alpine 和 chiseled 映像預設沒有，缺了 core 會拒絕啟動。

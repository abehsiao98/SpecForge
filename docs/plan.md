# 計畫

現在做到哪、接下來做什麼、還有什麼沒決定。計畫只有這一份。

- 每次開工只讀「現在」和「順序」，做到哪一項再讀那一項的說明。有變更或新需求時才讀整份，找有沒有衝突。
- 做完一項，就刪掉它那一列和說明，剩下的重新編號，再更新「現在」和 `README.md` 的「🚧」。

## 現在

- 模板：core 的 .NET 和 Hono、web 的 Next.js 做好了，mobile 還沒做。實機驗證 2026-12-31 兩個 core 都全部通過。
- `/discuss-requirements`、`/build-product`：第一輪試跑（2026-12-27）做到全綠。之後又改過 skill，測試在 2026-12-28 重跑，每一句都連過 3 次。第二輪試跑：「修成品」2026-12-29 走完了，成品修好、檢查全過；「改需求」等「突變測試」做完再試。
- `refactor-product-code`（每個 feature 變綠後重構）2026-12-31 加進 `/build-product`。測試只看它找出什麼、打算怎麼改；真的改程式、跑測試和還原，還沒在產品專案裡跑過，第二輪試跑時看。
- 測試的新做法 2026-12-29 定案，程式還沒開始改。只用一支 TypeScript 通用測試碼，2026-12-31 在真的模板上試過，兩個 core 和 web 都做得到，見「確認測試程式的做法」。
- `new-project`、`upgrade-stacks`：2026-12-28 重寫過，使用者還沒實際用過。

## 順序

做完一項才做下一項。E、G、H 是使用者常用的代號。

| 順序 | 做什麼 | 誰做 | 做完的標準 |
| --- | --- | --- | --- |
| 1 | 修 F39，再驗證「修成品」 | AI | 「修成品」的情況重放一次：不問畫面要改成怎樣，雛形改完馬上存成 commit，畫面不用改時不重跑測試；相關的測試每一句連過 3 次 |
| 2 | 通用測試 | AI，動手前先給使用者看計畫 | 兩個 core 的實機驗證都通過，故意做錯的例子都會紅；改到的 skill 都有測試，每一句連過 3 次；用新的 skill 把一個 feature 做到全綠；舊做法都刪掉了 |
| 3 | 把模板做好（G） | AI | 每一件都通過實機驗證 |
| 4 | 突變測試，先只做 `core` | AI，動手前先給使用者看計畫 | 兩個 core 的實機驗證都通過；改到的 skill 都有測試，每一句連過 3 次；第一輪的需求用新做法重做到全綠 |
| 5 | 第二輪試跑（E） | 使用者，在有 `C:\specforge-trial` 的那台電腦 | 發現的都記進 `feedback.md`，使用者選好要修哪些 |
| 6 | 精簡 skill 的格式檢查 | AI，刪之前先給使用者看清單 | 留下的每一項檢查都說得出擋的是什麼錯；靜態檢查通過 |
| 7 | 驗證換技術 | AI，很吃額度，開始前先問使用者 | 同一份規格換另一個 core 重做，做到全綠 |
| 8 | 更新技術（H） | AI，每一項由使用者決定 | 兩個 core 的實機驗證都通過 |
| 9 | mobile，和在原專案加一端 | AI | 符合 `docs/adding-a-stack.md` 的「合格條件」；只有一種前端的專案加得上另一種，後端和原本的前端沒有被改到，全部檢查都過 |
| 10 | 重新設計 `stacks/` 的格式 | 先和使用者討論，再由 AI 做 | 兩個 core 的實機驗證都通過 |

為什麼這樣排：
- 通用測試、把模板做好和突變測試，都排在第二輪試跑和驗證換技術前面，是使用者決定的：試跑用的產品專案在「突變測試」建立，模板那時就複製進去了，之後才改的試跑用不到。代價是試跑出問題時，比較難分是 skill、新測試還是模板的錯。
- 通用測試和突變測試分成兩項：合在一起太大，做到一半 `main` 上的 skill 不能用。
- 改 `stacks/` 的每一步，都照「把模板做好」每一件的做法驗證、審查。
- 精簡 skill 的格式檢查排在第二輪試跑後面：不急，也不影響產品。
- 更新技術排在把模板做好後面：那一項會加套件，一次更新完。
- 重新設計格式排最後，是使用者決定的。代價是前面每一項加進 `stacks/` 的東西，到時都要再搬一次。
- 部署沒有排進來：第一個系統要上線前才做（「待決定」）。

## 確認測試程式的做法

「通用測試」和「突變測試」的計畫照這裡的結果寫，兩項都做完就刪掉這一節。

2026-12-31 在暫存的專案試過，用真的模板、PostgreSQL 和樣本 30 個審過的例子。契約、資料表、產品程式、綁定和測試碼都是為了試才寫的，沒有放進這個 repo。要確認的都做得到，不用改成每種語言各一支：

- **兩個 core**：同一支測試碼、同一份綁定，Hono 和 .NET 都全過。30 個例子 Hono 約 1 秒，.NET 約 2 到 4 秒。
  - 每次從套好 migration 的資料庫複製一個來用（PostgreSQL 的 `create database … template …`），容器共用一個。
  - .NET 用 `WebApplicationFactory` 的 `UseKestrel(0)` 和 `StartServer()` 開真的連接埠，測試主機另外開一個連接埠讓測試碼設定時間。時鐘要自己寫一個 `TimeProvider`：`FakeTimeProvider` 不能往回調，下一個例子就回不到預設的時間。
  - 試的時候把限流調高了（`RATE_LIMIT_PER_SECOND`）：測試送得很快，預設每秒只收 100 個請求。
- **web**：Playwright 照同一份綁定操作 Next.js，後端接 Hono 和 .NET 都全過。全部跑完 40 到 45 秒：30 個例子一個約 1 秒，5 個 API 各擋一次共約 20 秒，因為 TanStack Query 重試完才顯示提示。
  - 每個動作做完，要等它引起的請求都回來才檢查，不然「看不到」的檢查會在畫面更新前就通過。
  - 比對雛形和成品的按鈕、欄位時，名稱裡的資料（例如「刪除『買牛奶』」）要先換掉，空白也要去掉。
- **每一端都做的檢查**（`decisions.md`「驗證關卡」）：都做得到，做對時沒有誤報。故意把網頁的篩選寫反、勾選時改到標題、拿掉連不上時的提示，都會紅。拿掉 Hono 的新增功能，會用到它的 10 個例子都紅在「產品沒做到」。
  - 「應該做哪些檢查」要由另一段程式只看 Gherkin 和綁定算出來，不和做檢查的程式共用，漏做才數得出來。
  - `changes` 指的是哪一筆，要在動作之前就認好：動作可能改掉用來找它的欄位。
- **故意讓測試程式漏做檢查**：忘了等檢查做完、跳過一句 `Then`、跳過「看不到」的檢查，在 Hono 和 web 上都會紅。試的時候抓不到的一種：「看不到」的檢查有做，但寫成永遠通過，30 個例子還是全綠。所以改成也要換一次（`decisions.md`「驗證關卡」），這個改法還沒試過。
- **突變測試**：夠快。同時跑 6 個，只改壞待辦功能的程式：

  | core | 改壞幾處 | 全部時間 | 沒抓到 |
  | --- | --- | --- | --- |
  | Hono（StrykerJS 10.3.0 的 `command` runner） | 43 | 14 秒 | 2 |
  | .NET（`dotnet-stryker` 5.2.0，一個 xUnit 測試啟動測試碼） | 19 | 約 60 秒，其中建置和分析約 25 秒 | 2 |

  - 沒抓到的 4 處都不是例子的漏洞：3 處改的是內部錯誤訊息、`Location` 標頭和馬上會被蓋掉的預設值，1 處是修改時去掉標題的空白，而樣本沒有修改標題的功能。
  - 紅的都是因為產品壞了：不是「產品沒做到」，就是改壞後根本啟動不了，沒有因為環境出錯而紅的。
  - .NET 另外有 4 處改壞後編譯不過，不算在內。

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
- 產出的程式在 React 狀態、資安和效能上，還有沒有寫得粗糙的地方。
- 跑完由 AI 讀那幾次對話的紀錄：在哪一步重讀、猜測或走回頭路，讀了哪些沒用到的檔案。

## 通用測試

解決「功能改了，測試忘了改」：測試直接跑審過的 Gherkin，不用再替每個功能寫測試碼。要做成的樣子在 `decisions.md`「規格」、「skill」和「驗證關卡」。

現在的 skill 和模板還是舊做法：AI 替每一端各抄一份 Gherkin，用 `dsl.md` 寫說明，再逐句寫成測試碼；沒有通用測試碼，也沒有突變測試。`write-bindings` 和 `review-bindings` 只先換了名字，做的事還是舊的。

先加新的，舊的留到全部換好才刪。使用者會在別台電腦 `git pull`，所以做到一半，`main` 上的 `/build-product` 也要能用。

1. **做法**，2026-12-31 使用者看過計畫、同意開始：
   - 檔案：`specs/truth/features/<名稱>.feature` 放審過的，`<名稱>.ai.feature` 放 AI 加的例子，不分端也不分模組。綁定都寫在 `specs/truth/features/bindings.yaml`。
   - 併入：照檔名和規則的標題找。規則改掉或刪掉時，AI 加在它底下的例子由程式拿掉並列出來，還適用的由 `write-bindings` 再寫回去。
   - 缺的動作：AI 加在另一個不受保護的檔案。只能加新的動作，不能蓋掉原本的，也不能加檢查；做完一樣要過通用測試碼的每一項檢查。
   - 控制項：綁定只寫欄位的名稱和值，測試碼自己看成品是輸入框、日期、下拉選單還是選項來操作。
   - 同時送出：先鎖住綁定的 `changes` 寫到的資料表（擋寫入，不擋一般的讀），兩個請求都卡住或做完了才放開，結果每次都一樣。只在 `core` 做。2026-12-31 在 PostgreSQL 上試過各 100 次：先讀再寫的每次都賣超，兩種正確寫法一次都沒有。
   - 新的例子一開始就是綠的：`write-bindings` 寫明原因（例如規則只有另一端要改），`review-bindings` 審原因成不成立。
   - web 一次只跑一題：30 題約 45 秒，不用同時跑。
   - 草稿不夠用、試的時候另外加的：字和值的對應（例如「已完成」是 `true`）、表格的每一列和「有 3 筆」各寫一筆資料、設定今天的日期、別人刪掉一筆、畫面上連續好幾個動作、`Then` 自己再呼叫一次 API、列表由上到下的順序，以及 `changes` 寫明是新增、刪除，還是改哪一筆的哪一欄。

   綁定的草稿，使用者看過：

   ```yaml
   # Given：直接寫進資料庫，每一端共用，沒寫到的欄位補預設值
   - step: 商品 {name} 的庫存有 {stock} 件
     data:
       products: { name: "{name}", stock: "{stock}" }

   # When：每一端各自怎麼做
   - step: 下單 {quantity} 件 {name}
     core:
       call: createOrder                      # 契約的操作
       body: { productId: "products[name={name}].id", quantity: "{quantity}" }
     web:
       open: 商品列表                          # 雛形的畫面
       within: "{name}"
       fill: { 數量: "{quantity}" }
       click: 下單
     changes: [orders, products.stock]        # 成功時只准動到這些

   # Then：每一端各自檢查什麼
   - step: 下單被拒絕，提示 {message}
     rejected: true                           # 資料庫前後要一樣
     core: { status: 409, response: { detail: "{message}" } }
     web: { see: "{message}" }
   - step: 商品 {name} 的庫存剩 {stock} 件
     core: { skip: 下單的回應沒有庫存，已經直接查資料庫 }
     web: { within: "{name}", see: "庫存 {stock} 件" }
     data:
       products[name={name}]: { stock: "{stock}" }
   ```

2. **模板**：
   - 先修 F3，單獨改、單獨審。
   - 通用測試碼一支，每個產品專案都用同一支；每個 core 加一個測試用的啟動檔，管怎麼啟動和換時鐘，web 的測試也用它。.NET 的可以是單獨的執行檔，不用 xUnit（2026-12-31 試過）。都列進 `protected`。
   - 一個指令把測試碼更新到已經建好的專案（`decisions.md`「stack 與版本」）。
   - 通用測試碼測 web 時還要做到：提示真的在畫面裡才算看到（F34）；遇到未處理的例外或 hydration 錯誤，直接算失敗；每個人各用一個瀏覽器；每一題結束時拍照（F38）。
   - `just` 加一個指令，只跑一端的一個 feature（F20）。也修 F5。
   - `.gitignore` 加上 `skill-temp/`（F31）。
   - 資安基線和執行它的步驟不動，所以 cucumber、Reqnroll 和 playwright-bdd 都留著，但只跑 `specs/baseline/`。功能的 Gherkin 只由通用測試碼跑。
3. **實機驗證**：`scripts/real-run.ts` 加上故意做錯的例子，每一個都要紅。至少要有：綁定寫太鬆、產品動到例子沒說到的資料、動作失敗但例子只驗「看不到」、測試程式漏做檢查、「看不到」的檢查寫成永遠通過。
4. **skill**：全部改好才一次 commit。
   - 併入驗收 Gherkin 的腳本只有一支：`discuss-requirements` 給使用者審之前用它試併，`build-product` 開工時用它併入。
   - `build-product`：`templates/tasks.md` 的「Gherkin 和 DSL」改成「綁定」，「測試」和「審測試」換成兩種：一行「審綁定」，所有的端一起審；每一端開始前一行「先紅」，由程式判斷是不是因為產品還沒做到才紅。`SKILL.md`「做下一行」第 5 步、`rules/tasks.md` 和 `scripts/tasks.ts` 裡認這幾行的地方一起改。
   - `write-bindings`：改成寫綁定和加例子，不再抄 Gherkin，也不換例子。加的例子寫在 AI 自己的那個檔案。
   - `review-bindings`：改成只審綁定和 AI 加的例子（F35）。
   - `write-bindings` 和 `review-bindings` 現在沒有 `evals/`，要補。審的考題用故意寫錯的綁定，只放程式抓不到的：做的不是那句話的意思、不用驗的原因不成立、加的例子超出規則。
   - `write-acceptance-rules`：找出這一輪的改變讓以前哪些例子不成立，那條規則照「原本：」的寫法重寫一份，只換例子。現在的規定寫「只有例子要換的不寫」，要改掉。
   - `write-acceptance-rules` 和 `shared-rules/gherkin.md`：意思一樣的事用同一種句子，每一端都綁得起來。也寫明哪些不寫進 Gherkin（`decisions.md`「要管的事寫在哪裡」）。
   - 其他還寫著舊做法的一起改：`shared-rules/places.md`（檔案位置）、`shared-rules/checks.md`（怎麼跑一個 feature 的測試）、`skills/build-product/rules/wrong-product.md`（要重做哪幾行）、`skills/write-product-code/`（讀 DSL、把錯交回哪一行）、`skills/refactor-product-code/SKILL.md`（從分端的資料夾讀規則）。
   - 樣本 `skills/build-product/evals/todo-project/` 轉成新格式，再重跑改到的 skill 的測試。
5. **走一遍**：在新建的產品專案，用新的 skill 把樣本的一個 feature 從綁定做到全綠，確定整條路是通的。整輪重做很吃額度，留到「突變測試」最後做一次就好。
6. **刪掉舊做法**：
   - `write-test-code`，和 `write-bindings` 的 `scripts/audit.ts`（改由通用測試碼執行前檢查，連同這個 repo 的 `scripts/audit.test.ts`）、`rules/dsl.md`、`templates/dsl.md`。
   - `stacks/shared/project/techstack.template.md` 的各端 BDD 工具、feature 由誰執行和「Gherkin/DSL」，連同 `stacks/registry.ts` 的 `techstack.bdd`、`techstack.features`，和每個 `stack.ts` 的 `techstack.tests`。測試策略不再寫「每一端都是 E2E」：`core` 是從 API 測，`web` 才是 E2E。
   - 只用來管 AI 寫的測試步驟的 lint、架構測試（.NET 的 `StepTests`）和它們在 `scripts/bad-code/` 的樣本。資安基線的步驟還用得到的留著。
   - stack 規範裡教 AI 寫測試步驟的段落。`nextjs-web.md` 寫的「不攔截」也要改，因為試「連不上 core」要擋掉請求。
   - 用 `git grep -i "dsl\|write-test-"` 確定沒有留下舊說法。
7. **文件**：`docs/adding-a-stack.md` 改成新的 stack 只要交代怎麼啟動，不用自己接功能的 BDD 測試：改 `verify`、`testServer`、合格條件第 5 點和「驗證」第 3 點，再加上通用測試的合格條件。`CLAUDE.md` 的「程式在哪」和「驗證」跟著改。

怎麼做得到、要注意什麼，見「確認測試程式的做法」。Expo 只在 2026-12-29 試過和 web 共用一份 feature 和綁定，那時是每個 stack 各自解讀綁定。

## 突變測試

解決「產品做錯了，測試還是綠的」：故意改壞程式的一小處，看測試會不會紅。要做成的樣子在 `decisions.md`「驗證關卡」。先只做 `core`，web 要不要做見「待決定」。

1. **寫計畫**，給使用者看過才動手。要定的有：時間上限，和時間不夠時先改壞哪些地方；由哪個 skill 判斷是不是真的漏洞；補的例子和綁定什麼時候審。
2. **模板**：`just` 加一個指令，對 `core` 的一個 feature 做突變測試。兩個 core 都有現成的工具。測試每啟動一次就重建一個 PostgreSQL 容器，突變測試會啟動很多次，要改成共用一個容器、每次各建一個資料庫。
3. **skill**：`core` 的每個 feature 重構完做突變測試，再重跑改到的 skill 的測試。
4. **文件**：`docs/adding-a-stack.md` 的合格條件和 `CLAUDE.md` 的「驗證」跟著改。
5. **從頭做一次**：在有 `C:\specforge-sandbox` 的那台電腦建新的產品專案 `C:\specforge-trial`，core 和第一輪用同一種，放進第一輪審過的 `acceptance/` 和 `ui/`，跑 `/build-product` 做到全綠。`C:\specforge-sandbox` 是舊模板建的，新的 skill 在那裡不能用。記下花多久、停下來幾次，和第一輪的 158 分鐘、4 次比。使用者同意做了，不用再問；很吃額度，在 5 小時額度剛重置時開始。

用什麼工具、要花多久，見「確認測試程式的做法」。

## 精簡 skill 的格式檢查

`write-skill/scripts/check.ts` 有 689 行，是最長的一支維護用程式，但只管 skill 的寫法，不影響產品對不對。

1. 列出它的每一項檢查：擋的是什麼錯，建議留還是刪，給使用者選。
   - 建議留：寫錯了 skill 就會走錯或找不到東西的，例如指到的檔案、Phase 和標籤都存在，流程走得完，檔案都有用到。
   - 建議刪：只挑用詞的，例如不准寫「適當」、「盡量」、「禁止」。代價是 skill 比較容易寫得模糊。
2. 刪掉選好的，`write-skill/` 裡只為了配合它們而寫的說明一起改。
3. 靜態檢查通過。

## 驗證換技術

證明規格夠當設計圖：同一份規格換一套技術，也做得出一樣的產品（`decisions.md`「架構與技術」）。

1. `/build-product` 現在只做這一輪改到的，先替它加上「照整份規格重做」的流程。
2. 建一個 core 選另一種的新專案（試跑用 .NET 就選 Hono），放進第二輪做完的規格，跑 `/build-product` 做到全綠。
3. 規格缺了什麼就補。

## 把模板做好（G）

使用者要的是：模板在資安、效能和 React 狀態管理上，設計本身就是好的，不是硬湊（`intent.md`「誰寫什麼」）。

每一件都照這樣做：改 `stacks/` → 靜態檢查和實機驗證通過 → 派 subagent 審查 → commit、push。照這個順序：

1. F1、F2：先把修法列給使用者選。
2. F9、F12、F22、F74：.NET 的檢查和錯誤訊息，和兩個 core 對 `pattern` 的讀法不同。
3. 照契約的亂數測試（`decisions.md`「驗證關卡」）：用 Docker 跑寫死版本的 Schemathesis。先只驗模板：對兩個 core 的 `probe/` 跑，接進 `scripts/real-run.ts`。記下誤報多不多、要多久：誤報少又跑得快，才也放進產品專案的 `just check`。限流照 F5 的修法調高。把 F1 和 F22 的錯放回去，要抓得到。
4. F21、F46：web 裝套件時太常停，和圖表套件裝不起來。
5. 登入預留：照 `decisions.md`「架構與技術」的登入，只做 core 的部分。.NET 加 `Microsoft.AspNetCore.Authentication.JwtBearer`。endpoint 預設要登入，所以實機驗證、通用測試碼和亂數測試送的請求也要帶測試用的 token。`stacks/` 裡寫著 no auth 的 4 個檔案，一起改成只預留驗 token、還沒有登入，`/discuss-requirements` 才會繼續把登入當成缺的技術。`techstack.template.md` 的 BFF 那一行也只留 web。
6. 後端的效能：同一個列表，通用測試比較有 1 筆和多筆資料時查了幾次資料庫，變多就紅，抓在迴圈裡查資料庫的寫法。.NET 只靠這個抓：2026-12-31 實測，分析器和架構測試都不擋。先確認兩個 core 都能從外面數到次數，做不到就告訴使用者。
7. web 的固定做法（見「web 的固定做法」），連同 F55：加 `@tanstack/react-form`。要用到登入的 401／403，所以排在登入預留後面。
8. 前端的效能：開 React Compiler（加 `babel-plugin-react-compiler`），不手寫 `useMemo`、`useCallback`，由 lint 擋；圖片和字型用 Next 內建的。建置變慢太多就不開 React Compiler。
9. 攻擊和效能測試：前面都做好後，在本機用模板建兩個暫存的產品專案（.NET 和 Hono 各一個），各做一個有登入、列表和表單的小功能，由 AI 實際去打，只打本機的。
   - 攻擊：繞過登入、偽造或改過的 token、看別人的資料、SQL injection、XSS、CORS、超大或很慢的請求、繞過限流、錯誤訊息洩漏內部資訊。
   - 效能：先放大量資料，再量列表、新增和更新在很多人同時用時的回應時間和錯誤率，看連線池用完時會怎樣；網頁量載入時間和 JavaScript 大小。
   - 做完的標準：每一種都寫明試了什麼、結果如何；找到的漏洞記進 `feedback.md` 並修好模板，再打一次確認擋住。能固定重跑的加進資安基線或實機驗證，效能的數字只留紀錄，不當成會變紅的檢查：每台電腦快慢不同。

這一項要加的套件和工具，使用者同意了；做的時候發現用不到或誤報太多就不加，並告訴使用者。

### web 的固定做法

- **錯誤頁和載入中**：`error.tsx`、`global-error.tsx`、`not-found.tsx` 和共用的載入中畫面。錯誤畫面顯示錯誤編號：core 回的錯用 `traceId`，web 自己的錯用 Next 的 `digest`，連不上 core 時沒有編號。
- **取資料一律經 TanStack Query**，設定由 hey-api 從契約產生。
  - 不用登入就看得到的頁面：伺服器先取一次，HTML 帶著內容送出，再由瀏覽器接手。之後做 SEO，只要由 `/build-product` 補各頁的 `title`、描述和 `sitemap`。
  - 伺服器先取的頁面一律在請求時才產生（Next 的 `connection()`），`next build` 才不會去打 core。取到 404 就回真的 404 頁；其他失敗由瀏覽器再取一次，因為 Next 在正式環境會藏起伺服器端的錯誤細節。
  - 只有查詢會重試，而且只在 5xx 和斷線時。新增、修改、刪除不自動重送：可能已經寫進資料庫。
  - 讓快取失效用產生的 key 函式、不帶參數，一次清掉所有分頁和篩選。
- **列表頁**：分頁和篩選放在網址，伺服器讀得到，按上一頁也回得去。附共用的分頁元件，照 `techstack.md` 的分頁格式。
- **`just check` 加上 `next build`**：有些錯只有正式建置才會出現，例如讀網址參數的元件沒包 Suspense。輸出放自己的目錄，不和 `just dev`、測試互搶。
- **錯誤解析**：ProblemDetails 轉成固定的種類：欄位錯誤、401、403、404、409、429、5xx 或斷線。有 `errors` 就是欄位錯誤，不管是 400 還是 409。畫面的文字一律用 core 給的 `detail`，斷線時用固定的字。401／403 先有固定的出口，之後做登入只改那一處。
- **表單**：用 TanStack Form，它直接接受 Zod schema，欄位路徑也和錯誤的 key 一樣。
  - 送出前去掉前後空白，再用契約產生的 Zod schema 檢查；去掉後是空的選填欄位不送。送出中停用按鈕。Zod 用內建的繁中訊息（`zhTW`）。
  - 欄位錯誤顯示在那個欄位；其他錯誤顯示在表單上一個共用的位置，附錯誤編號。
  - 更新時帶著讀到的 `version` 送出，成功後用回應的整筆重設表單，連存兩次才不會撞到自己。
- **時間**：共用元件用業務時區和 `zh-TW` 顯示，兩個都寫死。跟著瀏覽器或伺服器的話，兩邊印出的時間不同，React 會報 hydration 錯誤，而且部署後才壞。只有日期的值維持字串、不換算。也提供依業務時區算的「今天」，和把輸入的時間轉成 UTC 的函式。
- **資安**：web 的基線加一條「首頁的回應帶有資安標頭」，現在沒有測試。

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

### 在原專案加一端

做法照 `decisions.md`「架構與技術」的加一端。用「驗證換技術」做好的「照整份規格重做」，只做新的那一端。還要定：由哪個指令做，和雛形的版面怎麼用在另一種前端。

## 重新設計 `stacks/` 的格式

使用者要的是：照固定的格式填，就能新增一種技術。格式長什麼樣子還沒討論，先和使用者談。這一項只換 `stacks/` 的寫法，產品專案拿到的東西不變；`docs/adding-a-stack.md` 跟著重寫。

產品專案自己的規範要不要換地方放（「待決定」），這時一起決定。

## 待決定

| 要決定什麼 | 現在 | 什麼時候決定 |
| --- | --- | --- |
| web 要不要做突變測試 | 先不做。沒有現成的工具，要自己寫，做法見「web 的突變測試」 | 第二輪試跑後，看 `core` 多花的時間和找到的漏洞 |
| skill 要不要各自限制工具、換便宜的模型 | 只有 `review-bindings` 限制只能讀檔案。第一輪 8 個被叫的 skill 跑了 132 分鐘，95 分在等指令和等使用者同意，換模型不會快多少 | 第二輪試跑後 |
| 產品專案自己的規範放哪裡 | `.claude/constitution/`：每個 skill 都要多一步去讀，沒有規範時也會讀到空的說明。改放 `.claude/rules/` 的話，Claude Code 會自動載入 | 重新設計 `stacks/` 的格式時 |
| mobile 用什麼測試工具 | 還沒選。2026-12-29 試過 `jest-expo` 加 React Native Testing Library：不用模擬器，web 的 feature 和綁定檔直接能跑，突變測試也有官方工具，但只測到元件，沒測到裝在手機上的 App，不合「從外面測」（`decisions.md`「規格」）。選的工具要能由同一支通用測試碼操作。環境變數要設 `EXPO_PUBLIC_USE_RN_FETCH=1`，測試才連得到 core | 做 mobile 時，和要不要模擬器（「mobile」）一起定 |
| 真正的登入，和 mobile 要不要加 BFF | `decisions.md`「架構與技術」 | 第一個要登入的系統，或使用者提出時 |
| 怎麼發布 | 只用 `claude --plugin-dir`。走本機 marketplace 還是 git，還沒定 | 試跑都過、要正式使用時 |
| 部署 | 見「部署要一起定的」 | 第一個系統上線前 |

### web 的突變測試

決定要做才用到。2026-12-29 在暫存的專案試過，小功能約 3 到 4 分鐘，程式沒有留下。

- Stryker 不支援 Playwright。做法是用它的 `@stryker-mutator/instrumenter` 改寫元件，再用 `page.addInitScript` 設 `globalThis.__stryker__.activeMutant` 切換要弄壞哪一處，不用重新建置。
- 例子要在同一個程序裡跑：待辦清單的 31 個例子、弄壞 96 處，每一處都重開 Playwright 要 15 分鐘，同一個程序只要 2 分鐘。

### 部署要一起定的

- CI 和 Dockerfile，映像要不要做漏洞掃描。密鑰有沒有被 commit，也在 CI 掃描。
- 正式環境的壓測：「把模板做好」只在本機量過模板，上線的機器和流量不同。
- 正式環境的 migration：現在只在開發環境自動套用，第一次上線時不會建立資料表。上線後再改資料表，也要先在有舊資料的資料庫上試：測試都從空的資料庫開始，舊資料處理錯了不會紅。
- Hono core 在正式環境怎麼跑：現在的 `start` 是 Node 直接執行 TypeScript。
- 在 proxy 後面怎麼拿到真實的 IP 和追蹤編號（`security.md` §0）。拿到之後，限流改成依 IP 算：現在整台共用一個額度，一個人就能擋住所有人。web 伺服器先取資料時，也要把使用者的 IP 帶給 core。
- web 伺服器呼叫 core 的位址可能和瀏覽器的不同，現在共用 `NEXT_PUBLIC_API_BASE_URL`。
- TLS 和 HSTS、資料庫備份、log 送到哪裡、出錯時誰會知道。
- core 前面放連線池（例如 PgBouncer）的話，Hono 用連線參數送的 `statement_timeout` 預設會被拒絕，要改由資料庫角色或連線池設定。
- .NET 的映像要帶時區資料：Alpine 和 chiseled 映像預設沒有，缺了 core 會拒絕啟動。

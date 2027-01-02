# 計畫

現在做到哪、接下來做什麼、還有什麼沒決定。計畫只有這一份。

- 每次開工只讀「現在」和「順序」，做到哪一項再讀那一項的說明。有變更或新需求時才讀整份，找有沒有衝突。
- 做完一項，就刪掉它那一列和說明，剩下的重新編號，再更新「現在」和 `README.md` 的「🚧」。

## 現在

- 模板：core 的 .NET 和 Hono、web 的 Next.js 做好了，mobile 還沒做。實機驗證 2027-01-02 兩個 core 都全部通過。
- `/discuss-requirements`、`/build-product`：第一輪試跑（2026-12-27）做到全綠。之後又改過 skill，測試在 2026-12-28 重跑，每一句都連過 3 次。第二輪試跑：「修成品」2026-12-29 走完了，成品修好、檢查全過，2027-01-01 用改好的 skill 又重放一次，也都對；「改需求」等「突變測試」做完再試。
- `refactor-product-code`（每個 feature 變綠後重構）：2027-01-01 在產品專案裡改過程式，改完測試都過。改壞了要還原，還沒碰到過，第二輪試跑時看。
- 通用測試做好了：每個產品專案都用同一支測試碼（`stacks/shared/acceptance/`），AI 只寫綁定。2027-01-01 在新建的產品專案（Hono）把「新增待辦」從綁定做到全綠，共約 60 分鐘；故意改壞 `core` 3 處，每一處都紅。停下來 9 次，太多了，見 `feedback.md` 的 F77。
- `new-project`、`upgrade-stacks`：2026-12-28 重寫過，使用者還沒實際用過。

## 順序

做完一項才做下一項。E、H 是使用者常用的代號。

| 順序 | 做什麼 | 誰做 | 做完的標準 |
| --- | --- | --- | --- |
| 1 | 搬 `stacks/` 的資料夾，一個領域一個 | AI | 搬之前和之後建的產品專案內容完全一樣；格式由 `check-registry` 檢查；靜態檢查和兩個 core 的實機驗證都通過 |
| 2 | 縮短規範文件 | AI | 刪掉的每一條都指得出是哪個檢查擋的；靜態檢查和兩個 core 的實機驗證都通過 |
| 3 | 收緊綁定的寫法，加畫面的檢查，再補齊通用測試的樣本 | AI，要拿掉哪些寫法先給使用者看清單 | `feedback.md`「收緊綁定時修」修好；每一類都指得出是哪個例子或測試；靜態檢查和兩個 core 的實機驗證都通過 |
| 4 | 雛形和產品共用一套樣式 | AI，先給使用者看過樣子再做 | 樣式的來源只有一份；`draw-prototype` 和 `write-product-code` 的測試，每一句連過 3 次；兩個 core 的實機驗證都通過 |
| 5 | 突變測試，先只做 `core` | AI，使用者 2027-01-02 同意了計畫 | 第一輪的需求用新做法重做到全綠 |
| 6 | 驗收規則加狀態轉移 | AI | `write-acceptance-rules` 的測試，每一句連過 3 次 |
| 7 | 第二輪試跑（E） | 使用者，在有 `C:\specforge-trial` 的那台電腦 | 發現的都記進 `feedback.md`，使用者選好要修哪些 |
| 8 | 依領域整理 skill | AI，先列拆法給使用者選 | 想改某個領域時只要改一個 skill，並看得出會影響誰；改到的 skill 測試每一句都連過 3 次 |
| 9 | 驗證換技術 | AI，很吃額度，開始前先問使用者 | 同一份規格換另一個 core 重做，做到全綠 |
| 10 | mobile，和在原專案加一端 | AI | 符合 `docs/adding-a-stack.md` 的「合格條件」；只有一種前端的專案加得上另一種，後端和原本的前端沒有被改到，全部檢查都過 |
| 11 | 刪掉 `docs/` | AI，動手前再和使用者確認一次 | 沒有東西指到 `docs/`；靜態檢查通過 |

為什麼這樣排：
- 會改到模板的都排在從頭做一次（「突變測試」）之前：`C:\specforge-trial` 那時就把模板複製進去，之後才改的試跑用不到。代價是試跑會晚很多，使用者還沒確認要不要這樣排。
- 搬資料夾排最前面，是使用者決定的：後面每一項都會改到那些檔案，先搬才不用改兩次路徑。
- 突變測試排在第二輪試跑和驗證換技術前面，是使用者決定的：試跑用的產品專案在「突變測試」建立，模板那時就複製進去了，之後才改的試跑用不到。代價是試跑出問題時，比較難分是 skill、測試還是模板的錯。
- 改 `stacks/` 的每一步都照這樣做：靜態檢查和實機驗證通過 → 派 subagent 審查 → commit、push。
- 依領域整理 skill 排在第二輪試跑後面：不急，也不影響產品。
- 部署沒有排進來：第一個系統要上線前才做（「待決定」）。

## 第二輪試跑（E）

「修成品」試完了，還要試的是改需求和改過的 `new-project`。用的是「突變測試」最後重做好的 `C:\specforge-trial`。

開始前 AI 先修 F77：停下來太多次，照「從頭做一次」記下的次數，列修法給使用者選。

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
- 是不是只改到受影響的地方，原本的測試有沒有都還是綠的，新欄位的限制有沒有真的檢查到。
- 雛形的清單現在至少 30 筆：審的時候好不好用，想看清單空的樣子要一筆一筆刪，會不會嫌麻煩。
- 規格、程式和測試有沒有互相矛盾。出現一次，就加一個檢查一致性的 skill（使用者選了先不加）。
- `new-project` 的問題看不看得懂，建好的訊息夠不夠用。
- 產出的程式在 React 狀態、資安和效能上，還有沒有寫得粗糙的地方。
- 跑完由 AI 讀那幾次對話的紀錄：在哪一步重讀、猜測或走回頭路，讀了哪些沒用到的檔案。

## 搬 `stacks/` 的資料夾

一個領域一個資料夾，模板、規定和測試放一起：

```
stacks/
  acceptance/ contract/ database/ baseline/ project/   每個都是 module.ts、files/、rules/、tests/，沒有的不放
  languages/typescript/ csharp/
  core/hono/ dotnet/、web/nextjs/                      stack.ts、files/、root/、rules/、probe/、tests/
scripts/                                               實機驗證和維護用的小工具
.claude/skills/                                        upgrade-stacks、write-skill
```

1. 拿掉 `shared/` 這一層，`skeleton/` 改名 `files/`。模組也像 stack 一樣寫明複製到產品的哪裡，要放到好幾個地方的（例如 `contract`）怎麼寫由 AI 設計。
2. `scripts/` 裡的測試跟著領域走：通用測試的樣本、`bad-code` 和 `probe` 各歸各的，測 skill 腳本的放進那個 skill，跨領域的留在 `scripts/`。先確認 `write-skill` 的 `check.ts` 和 plugin 載入都接受 skill 裡有測試檔，不行就換放法。
3. 格式固定，由 `check-registry` 檢查，不只寫在文件。`docs/adding-a-stack.md` 跟著重寫。
4. 這一項只搬位置、改路徑：搬之前和之後用同樣的參數各建一個產品專案，內容要完全一樣。`security` 併進 `baseline` 會改到產品專案的內容，另外一個 commit 做。
5. `skills/`、`agents/`、`shared-rules/` 的位置不動，留給「依領域整理 skill」。
6. 搬完 `~/.claude/skills/write-skill` 的連結會斷：不改使用者的家目錄，告訴使用者怎麼重建或刪掉。

## 縮短規範文件

- lint、型別檢查、架構測試、模板或基線已經擋住的刪掉，只留它們管不到的（`decisions.md`「原則」的「stack 規範不重複模板和工具」）。`typescript.md` 是範本，例如 `security.md` §3 的整張標頭表可以刪。
- 刪每一條之前，先指得出是哪個檢查擋的。指不出來就留著，或先補檢查。
- 流程寫在 skill，寫法寫在 `rules/`：「先找模板有沒有現成的」寫進 `write-product-code`，「現成的有哪些」留在 stack 的 `rules/`。

## 收緊綁定的寫法，加畫面的檢查，再補齊通用測試的樣本

通用測試要穩到建立產品專案時不用再驗它。主要靠限制寫法，樣本只測限制擋不到的。

先收緊，要拿掉哪些寫法，先列清單和代價給使用者看再動手：

1. 錯的寫不出來：能用的寫法收到最少，寫錯名稱或少寫，執行前就擋下。
2. AI 少寫一點：能從契約、資料模型推出來的由程式補。推出來的不能讓檢查變鬆，推不出來的照樣要寫。
3. 句子固定：同一個意思用同一種句子，現在只有 `shared-rules/gherkin.md` 的文字規定。看能不能在 `just accept check` 列出很像的句子。只差一個字、意思相反的（例如看得到、看不到）不能誤報，做不準就不加。

再加畫面的檢查，由通用測試做，模板自己要先過：

- 手機和電腦的寬度都不能左右捲動。
- 缺標籤、對比不足這類用現成的工具，先查 `@axe-core/playwright` 合不合用、會不會誤報。
- 送出中不能再按一次，看得到載入中和失敗的提示：延遲或切斷真的請求來測。
- 做成檢查之後，`skills/write-product-code/rules/screens.md` 對應的文字刪掉。

最後補樣本，確認產品做對要綠、做錯要紅。用等價分類和邊界值挑：

1. 列出綁定每種寫法會碰到的情況和邊界，直接寫成測試裡的資料，不另開文件。先對照現有的樣本，只補沒有的。例如：
   - 表格 0、1、好幾列，和同一句話在不同例子的列數不同
   - 文字是空白、有引號、名稱互相包含；值沒寫、`null`、0
   - 時間跨日：業務時區和 UTC 不同天
   - 清單是空的、剛好一頁、多一筆；畫面上有同名的欄位
2. 每一類挑一個代表，做對要綠和做錯要紅都要有。不該支援的寫法，執行前就擋下，並說怎麼改。
3. 句子對到綁定、展開表格和預先檢查不用資料庫和瀏覽器，放進靜態檢查（`scripts/*.test.ts`），現在幾乎沒有這種測試。要操作資料庫或畫面的才放 `scripts/acceptance/`。
4. 不測所有組合，實機驗證不要明顯變久。

## 雛形和產品共用一套樣式

雛形和產品用同一套固定的顏色、間距、字級和基本元件樣式，來源只有一份。雛形維持純 HTML，不再每次自己寫一份 `style.css`。怎麼對到 shadcn 由 AI 設計，skill 仍然不寫技術名稱（`decisions.md`「原則」）。

## 驗收規則加狀態轉移

`write-acceptance-rules` 加規定，東西會變狀態時才用，例如訂單從未付款到已出貨：

1. 列出每個狀態和每個動作。需求還沒說的合成一題「待確認：」附建議，不一格一格問。
2. 能做的動作各有例子；不能做的也要有，並寫什麼沒有變。
3. 不測一連串動作的所有走法。
4. 加這個 skill 的測試。

## 突變測試

解決「產品做錯了，測試還是綠的」：故意改壞程式的一小處，看測試會不會紅。要做成的樣子在 `decisions.md`「驗證關卡」。先只做 `core`，web 要不要做見「待決定」。

指令（`just mutate`）、判斷用的 skill（`judge-mutants`）和文件 2027-01-02 都做好了，兩個 core 的實機驗證都通過。只剩從頭做一次：

在有 `C:\specforge-sandbox` 的那台電腦建新的產品專案 `C:\specforge-trial`，core 和第一輪用同一種，放進第一輪審過的 `acceptance/` 和 `ui/`，跑 `/build-product` 做到全綠。`C:\specforge-sandbox` 是舊模板建的，新的 skill 在那裡不能用。記下花多久、停下來幾次，和第一輪的 158 分鐘、4 次比。使用者同意做了，不用再問；很吃額度，在 5 小時額度剛重置時開始。

## 依領域整理 skill

目的：每個 skill 職責明確，之後可以依一個領域去改它。

1. 看 `build-product`（`SKILL.md` 和 `rules/`）哪些該拆出去，`shared-rules/` 的 8 份哪些其實只屬於一個領域。
2. 先列拆法和代價給使用者選，再照 `write-skill` 做。
3. 產品專案自己的規範從 `.claude/constitution/` 改放 `.claude/rules/`，讓 Claude Code 自動載入，每個 skill 拿掉去讀它的那一步。
   - 動手前先實際確認：`context: fork` 的 skill 也會自動載入。不會就不改，回報使用者。
   - 先想好怎麼和 stack 規範分開，更新時不會被蓋掉。
   - `decisions.md`、`shared-rules/places.md` 寫 `.claude/constitution/` 的地方一起改。
4. 拿掉 `skills/build-product/scripts/tasks.ts` 的 `takeOver()`（做到一半換電腦接手）：使用者說只有開發階段才常換環境。`.git/specforge-seen` 還要用，不動。之後找不到它時要停下來說清楚，不能漏掉改變又不說。
5. Claude Code 專用的寫法（`context: fork`、`agent`、`CLAUDE_PLUGIN_ROOT`、`CLAUDE_SKILL_DIR` 這類）盡量集中。集中會讓 skill 變難讀的就不做，也不為其他 AI 加相容層：只支援 Claude（`intent.md`「不做的」）。

## 驗證換技術

證明規格夠當設計圖：同一份規格換一套技術，也做得出一樣的產品（`decisions.md`「架構與技術」）。

1. `/build-product` 現在只做這一輪改到的，先替它加上「照整份規格重做」的流程。
2. 建一個 core 選另一種的新專案（試跑用 .NET 就選 Hono），放進第二輪做完的規格，跑 `/build-product` 做到全綠。
3. 規格缺了什麼就補。

## 等別人支援才能升的版本（H）

2027-01-01 全部升到最新穩定版時，這兩個升不上去。下次更新技術時再查，可以了就升：

- TypeScript 7：`typescript-eslint` 8.79.0 只支援到 6.0。不同時裝兩版。
- `playwright-bdd` 10：它指定的 `chokidar` 4.0.3 發布方式比之前的版本不可信，`pnpm-workspace.yaml` 的 `trustPolicy` 不讓裝。不為了它放寬。

## mobile

- 照 `docs/adding-a-stack.md` 加 Expo／React Native。先選測試工具（「待決定」）。
- 自動測試要模擬器，真的手機由使用者手動試。
- `new-project` 加一題「要哪幾個前端」，可以複選。現在是每一端都建出來。
- `new-project` 現在檢查每一個 stack 的工具，沒選到的也要裝。加了 mobile，只做網頁的人也得裝手機的工具，所以先問使用者要不要改成只檢查選到的。

### 在原專案加一端

做法照 `decisions.md`「架構與技術」的加一端。用「驗證換技術」做好的「照整份規格重做」，只做新的那一端。還要定：由哪個指令做，和雛形的版面怎麼用在另一種前端。

## 刪掉 `docs/`

前面全部做完才做，只有 `intent.md` 可以先搬；`decisions.md` 留到最後，前面幾項大改動都要查它。使用者 2027-01-02 同意：

- `plan.md`、`feedback.md` 直接刪；`adding-a-stack.md` 搬進 `upgrade-stacks`。
- `README.md` 加短短一節：目標、分工、不做的事，和影響全局的幾條決定。不是整份搬。
- `decisions.md` 其他的決定：有測試或檢查擋著的直接刪；檢查擋不到、又容易被改錯的，在那段程式旁留一行原因。
- `CLAUDE.md`、`README.md`、`upgrade-stacks` 和程式註解指到 `docs/` 的一起改。從現在起，新的程式和 skill 不再指到 `docs/`。
- 之後有新需求，拿 `README.md` 的那一節比對衝突。`CLAUDE.md`「有變更或新需求時」怎麼改寫，動手前先給使用者看過。

## 待決定

| 要決定什麼 | 現在 | 什麼時候決定 |
| --- | --- | --- |
| web 要不要做突變測試 | 先不做。沒有現成的工具，要自己寫，做法見「web 的突變測試」 | 第二輪試跑後，看 `core` 多花的時間和找到的漏洞 |
| skill 要不要各自限制工具、換便宜的模型 | 只有 `review-bindings` 限制只能讀檔案。第一輪 8 個被叫的 skill 跑了 132 分鐘，95 分在等指令和等使用者同意，換模型不會快多少 | 第二輪試跑後 |
| mobile 用什麼測試工具 | 還沒選。2026-12-29 試過 `jest-expo` 加 React Native Testing Library：不用模擬器，web 的 feature 和綁定檔直接能跑，突變測試也有官方工具，但只測到元件，沒測到裝在手機上的 App，不合「從外面測」（`decisions.md`「規格」）。選的工具要能由同一支通用測試碼操作。環境變數要設 `EXPO_PUBLIC_USE_RN_FETCH=1`，測試才連得到 core | 做 mobile 時，和要不要模擬器（「mobile」）一起定 |
| 真正的登入、通用測試怎麼用不同的人登入（現在每個人都送同一個假 token，驗不出「看到別人的資料」），和 mobile 要不要加 BFF | `decisions.md`「架構與技術」 | 第一個要登入的系統，或使用者提出時 |
| 怎麼發布 | 只用 `claude --plugin-dir`。走本機 marketplace 還是 git，還沒定 | 試跑都過、要正式使用時 |
| 部署 | 見「部署要一起定的」 | 第一個系統上線前 |

### web 的突變測試

決定要做才用到。2026-12-29 在暫存的專案試過，小功能約 3 到 4 分鐘，程式沒有留下。

- Stryker 不支援 Playwright。做法是用它的 `@stryker-mutator/instrumenter` 改寫元件，再用 `page.addInitScript` 設 `globalThis.__stryker__.activeMutant` 切換要弄壞哪一處，不用重新建置。
- 例子要在同一個程序裡跑：待辦清單的 31 個例子、弄壞 96 處，每一處都重開 Playwright 要 15 分鐘，同一個程序只要 2 分鐘。

### 部署要一起定的

- CI 和 Dockerfile，映像要不要做漏洞掃描。密鑰有沒有被 commit，也在 CI 掃描。
- 正式環境的壓測：只在本機量過模板，上線的機器和流量不同。
- 正式環境的 migration：現在只在開發環境自動套用，第一次上線時不會建立資料表。上線後再改資料表，也要先在有舊資料的資料庫上試：測試都從空的資料庫開始，舊資料處理錯了不會紅。
- Hono core 在正式環境怎麼跑：現在的 `start` 是 Node 直接執行 TypeScript。
- 在 proxy 後面怎麼拿到真實的 IP 和追蹤編號（`security.md` §0）。拿到之後，限流改成依 IP 算：現在整台共用一個額度，一個人就能擋住所有人。web 伺服器先取資料時，也要把使用者的 IP 帶給 core。
- web 伺服器呼叫 core 的位址可能和瀏覽器的不同，現在共用 `NEXT_PUBLIC_API_BASE_URL`。
- TLS 和 HSTS、資料庫備份、log 送到哪裡、出錯時誰會知道。
- core 前面放連線池（例如 PgBouncer）的話，Hono 用連線參數送的 `statement_timeout` 預設會被拒絕，要改由資料庫角色或連線池設定。
- .NET 的映像要帶時區資料：Alpine 和 chiseled 映像預設沒有，缺了 core 會拒絕啟動。

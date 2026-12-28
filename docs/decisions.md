# 定案

現行的定案：照這份做；要改先問使用者，改了就直接改寫這裡（舊說法在 git）。這裡寫定案後的樣子，還沒做到的列在 `plan.md`。讀程式就看得出來的細節不寫在這裡。

## 原則

1. **能用現成工具就不自己寫。** 新增任何依賴（套件、MCP、腳本）都要能讓專案少維護東西；只多一個入口、多一份資訊的不採用。
2. **真相只有一份。** 持久規格放 `specs/truth/`；每輪的工作文件用完即拋：不再維護，但留在 git、不刪檔。
3. **需求問題問使用者，技術問題 AI 自己決定並揭露。** 例外兩種：
   - 需求要用 `techstack.md` 沒有的技術，停下來問使用者：改成用現有的做，還是先停下來。技術只由 `stacks/` 決定，怎麼新增和更新見「stack 與版本」；專案建好之後，沒有 skill 會選技術或改 `techstack.md`。
   - 規格結構變更，動手前先給使用者確認（見「使用者流程」）。
4. **skill 不碰技術。** 支援哪些 stack 由 stack 模組決定。skill 只認得框架概念：端（core／web／mobile）、`specs/truth/`、`techstack.md` 與 `just` 指令，不出現技術名稱、工具或版號；init 也一樣。加一個 stack 不必改 skill。
5. **每份真相都有東西把關。** 能用機器檢查的交給 script，不能的由人：Gherkin＋DSL 由稽核腳本與測試、OpenAPI 由 lint＋產生程式＋型別檢查、資安基線由受保護的基線 Gherkin、`techstack.md` 由使用者，DBML 由「改資料結構一律先改 DBML」與規格結構變更的確認。
6. **用最少的內容把 AI 導到對的路。** 使用者不讀程式、只操作成品，假綠燈是最大的風險。硬性約束只放在產品上（lint、架構測試、打真實環境的測試），不放在流程文件上，也不稽核 AI 寫的中間文件。修衝突先刪或併規則，不加新規則。規則要寫成最省事的做法就是對的做法（例如實作規則本身，不是讓範例資料通過）。固定、可重現的工作交給 script，要判斷的才交給 AI。
7. **模板只放每個系統都會用到的。** 是好做法還不夠，要每個系統都會用到。資安、錯誤與追蹤、維運、設定與時間、資料與契約的慣例、web 的錯誤處理與資料取得，直接寫進 stack 模板，用測試或 lint 把關；模板只寫機制，AI 只填隨業務變動的部分。
   - 只有部分系統需要的，等第一個需要的功能出現，才由使用者用 `upgrade-stacks` 加進 `stacks/`。目前不在模板裡的：背景工作（含背景事件處理器）、OpenTelemetry 匯出、冪等鍵、API 版本、功能旗標、多租戶、操作紀錄、多語系、軟刪除、金額、cursor 分頁的程式（格式已寫在 `techstack.md`）。
   - 每個系統都要、但得先由使用者決定的（例如部署），先問使用者。
   - 隨業務擴充的位置用結構做插槽，不靠註解標記：endpoint 與服務註冊放在各 slice 的資料夾、自動掛上；資料表一張一個檔；組裝檔受保護。
8. **規範不重複模板與工具。** lint 或骨架已經擋下的，stack 規範不再寫；規則搬進模板後，同時從規範刪掉。模板已做的事，規範只寫一行「已做 X（在哪個受保護的檔案），功能裡不要再做」。規範只寫 AI 寫功能時要照做或要避開的事。模板的註解只在不寫會被改壞的地方留一行原因。
9. **可以調整的參數不寫死，各只有一個地方管。** API 的限制寫在契約（例如每頁上限在共用參數 `Limit`），程式照契約讀；執行環境的設定走環境變數，有預設值、不合法就拒絕啟動。
10. **模板用高槓桿的現代寫法。** 優先用平台原生的新機制（例如 pnpm catalog、`devEngines`），不自造機制；選之前先查 Context7。
11. **只管風格的 lint 是刻意的。** 產出的程式要像嚴謹的工程師手寫的（例如型別用 `type` 不用 `interface`、函式用 arrow），不為了少摩擦拿掉。lint 管不到的可讀性（淺巢狀、提早 return、註解寫為什麼）才寫進規範。

## 規格（產品專案裡）

- `specs/truth/`：持久真相，唯一來源。
  - `features/<端>/<模組>/*.feature` 與 `dsl.md`：介面 Gherkin 與 DSL。
  - `contracts/`：OpenAPI，core 的 API 唯一的契約。
  - `data/`：DBML，資料模型唯一的真相。需求改了就重跑流程，`design-data` 先改 DBML，程式照著改；實作途中發現資料結構要改，一律回 `design-data` 先改 DBML，不直接改程式。不做 DBML 與資料庫的比對：會影響行為的資料規則本來就是驗收情境，測試會驗資料庫狀態；比對容易假紅燈，又要維護。真的出現不一致，改由 script 從 DBML 產生資料表程式（DBML → SQL → 暫時的資料庫 → ORM 自己的反向工程工具），不做事後比對。
  - `techstack.md`：用了哪些技術，不寫版號。設計階段（`design-data`、`design-api`）要知道的限制都跟選哪個 stack 無關（例如 PostgreSQL、UUID v7、ProblemDetails、契約與資料的慣例、業務時區），寫在這裡；設計階段不讀 stack 規範，設計不遷就某個 stack。
- `specs/plans/NNN-<slug>/`：每輪需求的工作區，用完即拋，只有三種文件：驗收 Gherkin（`acceptance/*.feature`）、UI 雛形（`ui/`）、`tasks.md`。
- `.claude/constitution/`：這個專案自己的規範，叫專案規範；skill 遵守的那份才叫憲法。要客製寫在這裡，不改 stack 規範。`init` 以外的每個 skill 開始時，有才讀。
- `.claude/rules/`：init 複製進來的 stack 規範，依路徑自動載入，跟骨架、版號一起固定。寫 code 時先讀 `techstack.md`；stack 規範和專案規範不一樣時，照專案規範。

| 文件 | 誰寫 | 使用者審嗎 |
| --- | --- | --- |
| 驗收 Gherkin、UI 雛形 | AI（依使用者描述與問答） | 審 |
| 介面 Gherkin、`dsl.md` | AI | 不審 |
| OpenAPI、DBML | AI | 平常不審；規格結構變更動手前確認 diff |
| 程式碼、測試 | AI | 不審；使用者只操作成品 |

不畫 activity、sequence、state、class 等行為圖。

**Gherkin＋DSL**
- 每個 Gherkin 句型對應恰好一句 `dsl.md`，一句一段：參數、表格、預設值，`Given`、`When` 寫做法，`Then` 寫檢查。不用表格：一格要塞好幾件事，讀不下去。
- 稽核腳本檢查：每個 step 恰好對應一句（0 句＝漏、超過 1 句＝重複），沒有用不到的句子；從第一輪算到這一輪，每一端寫的規則和使用者審過的一樣，少的和多的都列出來。
- 「檢查」同時驗回應與權威狀態（資料庫或 store 的真實狀態）；失敗的請求要驗狀態沒被污染。
- 權威狀態寫到業務物件層級（例如「訂單與庫存未被污染」），不綁 DBML 欄位；欄位由 AI 寫 step 時對照 `specs/truth/data/` 決定。
- 模組專屬的句型放 `<端>/<模組>/dsl.md`；完全相同且跨模組共用的才放 `<端>/dsl.md`。同一句型只有一個位置。

## 使用者流程

使用者的 `/` 選單只有 `/specify`、`/build`，加上專案開始時跑一次的 `init`。

| 指令 | AI 做什麼 | 使用者審什麼 |
| --- | --- | --- |
| `/specify` | 需求太大先切，`techstack.md` 沒有的技術先問 → 寫驗收 Gherkin，沒說清楚的列成題目，由使用者選要問哪幾題、問到哪裡停 → 停了，有畫面時加做 UI 雛形 | 一次：對話中的摘要＋驗收 Gherkin＋UI 雛形 |
| `/build` | 資料與 API 設計 → 介面 Gherkin 與 DSL（含稽核）→ 接上資料模型和契約 → 一端一端做，先 `core`：測試先紅 → 另開的 Claude 審測試 → 產品碼，一次一個 feature → 改到的畫面和雛形比 → `just check` 全綠、commit、回報 | 操作成品，發現不對直接跟 `/build` 說；規格結構變更動手前確認 diff |

**/specify**
- 需求要用 `techstack.md` 沒有的技術（例如要存 LocalStorage，但專案用的是後端與資料庫）時，先問使用者，不照單全收。
- 一輪最多 5 個故事，一個故事是一段使用者做得完、看得到結果的事（例如待辦清單的新增、查看、完成、刪除是 4 個）。超過時先問使用者這一輪做哪幾個，附上建議，再問其他問題；沒做的寫進「不做」，留到下一輪。
- 問到哪裡停由使用者決定，因為需求要講多清楚沒有盡頭。每次都列出還可以問的題目：一題一行，寫明不問會怎麼做。還沒審過的一輪也列出已經定的規則；審過的不再列，不然要回答的那一題會被埋住。使用者選要問哪幾題，一次最多細問 3 題；說「這樣就好」或「其他你決定」就停。AI 想不到要問什麼時照實說，問使用者夠不夠，不自己說需求清楚了。
  - 沒選來問的，停了之後照建議寫成規則，審的時候列出來，不能當成使用者說過。
  - 使用者不會主動講的情況也列成題目：每個故事都先想一次，例如兩個人同時改同一筆、同一件事送出兩次，會讓使用者看到不同的結果才算。不另外寫分析的文件；只影響技術的由設計的 skill 決定。
  - 使用者沒提到的功能當作這次不做，寫進「不做」。技術、畫面和文字的細節由 AI 決定，審的時候列出來，不拿小事一直問。
- 說清楚的才寫成規則。沒講到、說得模糊和前後矛盾的，在驗收 Gherkin 裡只用註解列成「待確認：」的題目，使用者回答了或說停了才寫成規則、題目拿掉。問使用者的只有這些題目，主對話不自己多加：使用者說停之後都會變成規則，多加的會和定過的重複，或讓成品多做不需要的事。停了才畫雛形，畫的時候才發現的也一樣列、一樣問。
- 需求只寫在驗收 Gherkin，沒有另外的規格檔：分成兩份的話每條規則都要寫兩遍、改兩遍，使用者又只審其中一份。
  - 使用者說的話也不另外存一份：使用者常常還沒想清楚，照抄只是把不清楚的留下來。斷線最多少掉還沒寫進去的那幾句，再說一次就好。
  - 一個故事一個檔案，全部故事都要守的寫在全域那個檔案；每一條規則是一條 Rule。
  - 不是 Rule 的寫在說明裡：故事、「畫面」（使用者指定的樣子）、「不做」、「刪除」（不再要的舊規則）寫在 Feature 的說明，「原本」（改掉之前的規則）寫在那條 Rule 的說明。
  - 有哪些資料由 `design-data` 從規則推，不另外列。
- 摘要在對話中產生、不存檔：做什麼、不做什麼、哪些情況會被拒絕，10 行以內。
- 驗收 Gherkin 的 Example 一個只驗一條規則，粗看也能一眼看懂。
- 審完直接回覆就能改，不用再打一次指令；可以了就開新對話打 `/build`，它只讀檔案，不需要前面的對話。
- UI 雛形只在 `/specify` 做，輸入是驗收 Gherkin。有畫面的每一輪都是完整的一份：從上一次的雛形複製過來再改，沒改到的畫面也在。直接用瀏覽器打開就能點，全部頁面共用一份樣式。

**/build**
- 開工先把審過的規格存成 commit，那就是起點：規格和 `specs/truth/` 改了什麼，一律和起點用 git 比，不手寫紀錄。
- 寫測試之前先把新的資料模型和契約接上程式（資料表、migration、舊程式改到能編譯），新的規則還不做：資料表沒有先做，後端的測試連編譯都過不了。
- 一端一端做，先 `core`：web 的測試打真的 `core`、靠它準備資料，整輪的測試一起先寫的話，web 每一題都會死在準備資料，看不出紅得對不對。
- web 的每一題結束時，把每個人最後看到的畫面用電腦和手機的寬度各拍一張；雛形改到的每一個畫面，做完之後和雛形比一次。功能的測試驗不到按鈕多高、字多大。
- 不做：每條 DSL 各開一個 subagent、每種文件各一道審查，以及研究、系統分析、truth 變更紀錄這些中間文件。

**規格結構變更要先確認。** API 與資料設計平常不給使用者審，由測試全綠保證行為；但下列變更動手實作前，先列出白話摘要與 DBML、契約的實際 diff 給使用者確認。否則 AI 可能為了讓測試通過改掉 schema：測試全綠，但模型建歪。
- 資料：新增資料表；刪表、刪欄位、改型別、改名；選填改必填、既有的表新增必填欄位（這兩種要替舊資料補值，補什麼是業務決定）；既有的表加上不能重複，或長度、範圍改小（舊資料不合新限制時成品會打不開，測試卻全綠：測試的資料庫是空的）。新增選填欄位、加一般的索引，和放寬的改變（必填改選填、長度或範圍改大）不算。
- 契約：刪除或改名 endpoint 與欄位、改型別、請求多一個必填欄位或從選填改必填、刪 enum 值。新增 endpoint、選填欄位與 enum 值不算。body 欄位照 OpenAPI 的自然語意（該必填的列進 `required`），所以看 `required` 清單，不看能不能送 null。
- 時機：API 與資料設計做完、寫介面 Gherkin 前確認一次；實作途中又碰到也停。
- 設計時找到驗收 Gherkin 沒寫、該由使用者決定的事，先標出來，不替使用者決定，也不找到一件就停一次：資料與 API 設計都做完，再照 `/specify` 的問法一次問完。定下來的寫成規則、補進設計，和結構變更放在同一則請使用者確認，不另外審一次。所以設計這一段停 2 次：問一次、確認一次；沒有要問的就只停確認那一次。
- 其餘由 AI 改、測試把關。`/build` 收尾時用白話列出這一輪改了哪些規格和原因；同一份報告也列出有已知漏洞的套件（`just audit`）與這一輪有風險的 migration（`just migration-report <起點>`），只列出、不讓檢查變紅。

**迭代**

| 情況 | 做法 |
| --- | --- |
| 開工前想改（審完 `/specify`、還沒 `/build`） | 直接回覆，或再打 `/specify`，修訂同一輪：改驗收 Gherkin 並清掉矛盾的舊說法，UI 雛形跟著改；修完一樣審一次（只看差異）。 |
| 實作途中發現問題 | 分三級。① 一般技術缺口：不停、不問，選最小、最可逆的方案並揭露風險。② 介面 Gherkin／DSL 矛盾或無法唯一落地，或資料結構要改：交回上游（`write-interface-gherkin`、`design-data`）修正，不動使用者審過的驗收 Gherkin，也不在程式裡偷偷吸收；是規格結構變更就先確認 diff。③ 缺 UI 雛形、缺技術，或設計做完之後才發現需要改驗收 Gherkin（需求本身有問題）：停下來問使用者 → 改驗收 Gherkin 與 UI 雛形 → 給使用者看差異、確認後，從受影響的步驟接著跑。 |
| 操作成品發現不對 | 直接跟 `/build` 說，它先對照審過的驗收 Gherkin 與 UI 雛形。① 審過的有、成品沒做到：先查測試為什麼沒抓到，改測試或補測試，讓它因為這個問題變紅，再修產品碼，最後 `just check`；只是樣子和雛形不一樣的，照雛形那一頁改，不用先補測試。`tasks.md` 對應的行改回沒打勾，不動使用者審過的。② 審過的就是那樣、但使用者不想要，或審過的沒提到：是改需求，`/build` 直接接到 `/specify` 開始問，不叫使用者自己再說一次；開新的一輪，審完開新對話用 `/build` 做。兩種都有時先修成品，改需求的記在 `tasks.md`、完成報告再提：成品修到一半就談需求的話，會改到已經審過的那一輪。 |
| 做完後想改 | 再打 `/specify`，開新的一輪（002、003…），舊的留作歷史；`/build` 只做有變動的部分，既有測試維持全綠。 |

`/specify` 看最新一輪的 `tasks.md` 有沒有全部打勾，決定修訂同一輪，還是開新的一輪。

**skill**

照職責拆成 11 個，照執行的順序：

| skill | 只負責 |
| --- | --- |
| `init` | 建立專案，技術從 `stacks/` 照抄 |
| `specify` | 排需求的順序、需求太大先切、問清楚需求、請使用者審 |
| `write-acceptance-gherkin` | 使用者審的驗收 Gherkin：這一輪的故事、規則和例子，和還沒說清楚的題目 |
| `draw-prototype` | UI 雛形，有畫面才做 |
| `build` | 排建置的順序、續跑、結構變更的確認、中途的問題、收尾、成品不對時的修正 |
| `design-data` | 資料模型 |
| `design-api` | API 契約，檢查並重產程式 |
| `write-interface-gherkin` | 每一端的 Gherkin 與 DSL |
| `write-tests` | 一端的測試程式，先正確地紅 |
| `review-tests` | 另開的 Claude 審一端的測試，也對照驗收 Gherkin |
| `write-code` | 產品碼：接上資料模型和契約、一次一個 feature、照雛形改畫面 |

- 一個 skill 只負責一件事：以後要改那件事，只動那一個 skill。skill 之間用產物交接。
- 只有 `init`、`specify` 與 `build` 跟使用者說話；其他 skill 只寫自己的產物，發現沒說清楚的就標在檔案裡或回報，由它們去問。
- 好幾個 skill 都要的規定放 plugin 根目錄的 `shared-rules/`：憲法、檔案放哪、誰決定、怎麼問使用者、怎麼回報、檢查怎麼跑、程式和 Gherkin 怎麼寫。憲法從 `skill-form-sop/` 原樣複製，要改就改那一份再複製過來；`upgrade-stacks` 不在 plugin 裡，自己放一份。
- 寫法照 `skill-form-sop/`：主檔只寫步驟，規定做到那一步才載入；測試放在每個 skill 自己的 `evals/`。
- 使用者的 `/` 選單只有三個入口，其餘設 `user-invocable: false`。這只是從選單拿掉，Claude 還是看得到它們的 description，所以 description 寫明只在別的 skill 叫它時用，不然直接叫到就跳過審查。`/specify`、`/build` 維持 Claude 可自動觸發。`init` 加 `disable-model-invocation: true`，只能由使用者打 `/specforge:init`（它會建立整個專案骨架）。
- `/build` 不用 `allowed-tools` 放行自己的腳本：建議使用者用自動模式開 Claude Code，本來就不會逐一問。
- 別的 skill 叫的 8 個 skill 都在自己的對話裡執行（`context: fork`、`background: false`）：每次都從乾淨的對話開始，只專心做一件事，也不會做到後面被壓縮掉規定。它們看不到主對話，要知道的都從產物讀：`build` 叫的讀 `tasks.md`，`draw-prototype` 讀驗收 Gherkin。使用者剛說的還不在任何產物裡，由 `specify` 附給 `write-acceptance-gherkin`。`review-tests` 用 `agents/reader.md`，只能讀檔案。
- `specify` 和 `build` 在主對話執行，因為只有主對話能問使用者；它們只排順序和跟使用者說話。做到哪裡看檔案就知道，所以壓縮或斷線後從第一個 Phase 重新開始。壓縮後讀過的規定會不見，摘要卻寫著讀過哪些檔案，AI 會當作讀過了，所以 `SKILL.md` 開頭寫明「摘要不算讀過檔案」：沒寫的那次一份都沒重讀，寫了的 3 次都重讀。試跑從審過的規格做到全綠，主對話最多用到 183k token、沒有壓縮過；現在的模型預設到 400k 才自動壓縮。
- `tasks.md` 只由 `build` 的腳本 `scripts/tasks.ts` 改：起點的 commit，和要做的每一行。一行就是叫一個 skill 做一次，要改的每一件寫在那一行底下；最後一行是「全部檢查和 commit」，所以全部打勾就是做完。
  - 有哪幾行、什麼順序、每一行叫哪個 skill，寫在 `templates/tasks.md`，要改流程就改那裡。
  - 規格改了之後哪幾行要跟著重做，由腳本看 `specs/truth/` 從上次打勾到現在改了哪些檔案決定。看過哪些記在 `.git/` 裡腳本自己的檔案，所以使用者取消暫存或先 commit 都不影響。
  - 每一行只印出還沒做的，和使用者決定過的。一個 feature 只聽到自己的 Gherkin 改了什麼，聽不到別的 feature 的。做完的或別的 feature 的也印出來的話，被叫的 skill 會再做一次。
  - AI 只判斷做好了沒、哪幾行要重做和為什麼、先做哪個 feature、哪些要告訴使用者。讓 AI 自己改 `tasks.md` 的話，會漏掉要重做的測試，也會沒看到結果就往下做。
- 續跑：先重跑打勾的 feature，紅的改回沒打勾，再從第一行沒做完的接著做；驗收 Gherkin 在設計之後改過，就從設計重新走。
- 全綠後自動 commit、不 push，下一輪從這個 commit 算起。

## 驗證關卡（產品專案裡）

1. 機器檢查：每個任務完成時跑相關的測試、型別、編譯、lint 與契約 lint；沒過不能打勾。改契約的 skill 改完就跑契約 lint 並重產契約的程式。
2. 測試先正確地紅：紅的原因必須是 assertion 失敗或產品行為不對，才能寫產品碼。寫測試時看過就好；還沒寫過程式的 feature，動手前不再跑一次：產品還不存在時，驗得再鬆的題目也會紅，抓不到假綠。
3. 一端的測試寫完、寫產品碼前，另開一個 Claude 審那一端的測試：測試有沒有照 DSL（含權威狀態），每一條驗收規則有沒有漏掉或走樣。第一次審全部，之後只核對上次列的問題有沒有改好；改 3 次還有問題就告訴使用者。
4. 最小程式是實作規則本身，不是讓這一筆範例通過：不寫死、不放寬斷言、不 mock 自己的程式或資料庫、不加用不到的抽象層。
5. 轉綠後 refactor：產品碼對照該端的 stack 規範與 VSA／SOLID 整理。
6. `/build` 最後一步是 `just check` 全綠（各端的 lint、型別檢查、架構測試與 BDD 測試，由 init 依所選 stack 產生）。

- 受保護骨架：各 stack 列出受保護的路徑（資安骨架、lint 設定、架構測試、資安基線），init 寫進專案 `.claude/settings.json` 的 `ask` 規則，AI 要改先說明原因、由使用者確認。加套件、升套件的指令也列進 `ask`。程式碼不能用註解關掉 lint 規則。
- 不採用：自訂 ESLint 規則（用內建規則的設定擋特定寫法不算）、mutation testing、每步都跑的多層 eval、獨立的程式碼品質審查。
- 已知風險：refactor 由寫 code 的同一個 Claude 做，可能有相同盲點；品質不足再加獨立審查。

## 架構與技術

- 單一服務，VSA（Vertical Slice Architecture）。
- 端：`core`（必有：全部領域邏輯、資料庫與權威契約）、`web`、`mobile`；前端（`web`、`mobile`）可以複選，至少一個。選 stack 與 BDD 都以端為單位：每一端各有自己的 Gherkin 與 DSL，寫法都一樣、不綁 stack，只有 step 綁定與 runner 隨 stack 不同。
- 框架擁有「框」：`services/core`、`apps/web`、`apps/mobile`、`packages/*`、`specs/truth/` 不隨技術改變；stack 只決定自己槽位裡的結構。core 選 .NET 時，.NET solution 與 pnpm workspace 並存，只靠契約產生的程式銜接。
- core：Node（Hono）或 .NET（Minimal API）。web：Next.js。mobile：Expo／React Native。
- 換技術：規格是設計圖，stack 只是照圖實作。每個專案用哪個 stack 在 init 時選定，不在同一個專案裡切換；要換，就拿同一份規格（`specs/truth/` 和最新的 UI 雛形）用新的 stack 重做，不做遷移機制。
- 契約：`specs/truth/contracts/openapi.yaml` 是唯一的權威契約。過線的資料形狀（DTO、enum、ProblemDetails）一律由契約產生，不手寫，也不放進 `packages/shared`。web 呼叫後端只用契約產生的 client，位址由環境變數設定；lint 擋自己發請求的寫法。
- web 不經自己的伺服器轉接：瀏覽器直連 core，伺服器先產生畫面時也直接向 core 取資料。呼叫後端只有一條路：不寫 Server Actions 與 route handler；web 要不要有自己的伺服器層，跟真正的登入一起定。
- BFF（可選）：多客戶端或需要客戶端專屬調整時，web／mobile 才各自加一層薄 BFF，只做轉接（調整回應形狀、登入 session、彙整呼叫），不含領域規則、不碰資料庫。BFF 不自成 BDD 端，由 UI E2E 與 core E2E 前後夾住。
- `packages/shared`：純 TS 的共用 util（`Result`、`assert`、`ValueOf`）。
- 資料庫 PostgreSQL；主鍵 UUID v7，原生產生；錯誤格式 ProblemDetails（RFC 9457），所有端一致。
- 開發環境：`compose.yaml` 提供開發用的 `db`（保留資料，只開給本機）與測試用的 `db-test`（tmpfs）；`just dev` 起資料庫與各端的開發伺服器，是使用者驗收成品的入口。
- migration：一律以 `just migration <名稱>` 產生；開發環境啟動時套用，測試也從 migration 建資料庫。改了資料模型沒產 migration，測試就紅。
- 測試：core 用 Gherkin＋DSL，跑真的 PostgreSQL（Testcontainers）；web 用 playwright-bdd 打真的 core（`just core-for-tests`），不攔截請求，每個 scenario 前清空資料表，一次只跑一個；mobile 的測試工具未定。
- 登入：core 的模板預留 JWT Bearer 驗證：只驗章、不自發 token，測試用對稱的 dev key 簽假 token；401／403 有固定出口。角色與權限之後做到時再定。
  - 真正的登入優先用外部託管的 IdP（不點名 vendor）：core 只用現成函式庫對 JWKS 驗章，不自發 token、不存密碼、不自刻 JWT 密碼學；有掌控、成本或資料落地的需求才改用成熟的自架方案。互動登入（OIDC）與 session 由 BFF 負責，core 只驗 token 與做領域授權；web 要不要因此加 BFF，跟真正的登入一起定。具體的 IdP 與套件屬於新技術，由使用者用 `upgrade-stacks` 決定並加進 `stacks/`。
- .NET 的 API 與測試是兩個專案、一個 solution。API 不開 `InvariantGlobalization`：測試讀 zh-TW 的 feature 要文化資料，正式程式與測試要用同一種文化設定，否則測試綠、上線壞。
- 工具鏈：所有腳本一律 TypeScript，由 Node 直接執行，不建置、不用 JavaScript 或 Python。ESLint 設定唯一的例外是一行 `.mjs` 轉接（`export { default } from './eslint.rules.ts'`），不加 `jiti` 或實驗旗標。Node 直接執行的 TS 開 `erasableSyntaxOnly`。TypeScript 用 Biome 排版、ESLint 管架構，兩套都留。

## stack 與版本

- `stacks/` 就是 registry（結構見 `stacks/registry.ts` 開頭）：照固定的格式加一個資料夾，就多一種可以選的技術。只在這個 repo 裡新增，步驟與合格條件見 `docs/adding-a-stack.md`；不讀外部的資料夾，使用者也不在自己的專案裡擴充。
- 共用層放不管選哪個 stack 都適用的，依領域分資料夾，每個領域自己寫它保護哪些檔案、需要哪些工具與指令。語言的寫法規範與檢查它的設定放 `languages/<語言>/`：規則是框架選的，但適用範圍是語言、跟 stack 無關；stack 與領域宣告自己用了哪些語言，init 只複製用到的。
- stack 只放這個 stack 特有的做法與範例。兩個 stack 有相似的規則也各寫各的、各附自己的範例，不硬抽成共用；只有概念層、每個專案都用到的（資安、契約、基線）放共用層。規格放共用層、跑規格的程式放 stack：基線的 feature 只有一份，各 stack 自己寫步驟。
- 不追求對稱，只守邊界：同一端的不同 stack 不必行為一致，只對齊契約與資安基線。用戶端（web、mobile）依賴的 core 行為一律寫進契約或資安基線；不做兩個 core 的逐項比對或比對工具，也不為了跟另一個 core 一樣而改。
- 版本：
  - stack 模組寫精確版號，就是上次實機驗證過的版本；init 照抄，不上網查。使用者電腦上要裝的工具（Node、.NET SDK）只寫下限與允許的範圍。`/build` 途中才裝的套件也由 stack 事先列出、寫死版本。
  - 專案裡版號只在一份清單：npm 是 pnpm catalog（strict），.NET 是 Central Package Management（工具在 `.config/dotnet-tools.json`），PostgreSQL 映像在 `compose.yaml`。依賴用精確版號＋lockfile。
  - 寫 code 時用 Context7 查專案鎖定版本的文件；stack 規範只寫骨架與慣例，不寫版本差異或語法地雷。
  - `/build` 進行中不改任何版本，連修 bug 的小版本也不動；遇到只有新版才解決得了的問題，停下來提出。
  - 更新或新增技術只在使用者要時做：使用者在這個 repo 跑 `.claude/skills/upgrade-stacks/`，查新版與更好的替代（要有明確證據），或加入現在沒有的技術，由使用者決定：小更新合成一題，可能不相容、換掉和加入的各自一題；只改 `stacks/`，再建全新專案驗證。其他時候 AI 不查、也不提新版本。
  - 查新版用現成的指令：把 `stacks/` 寫死的套件放進一個臨時專案，跑 `pnpm outdated` 和 `dotnet list package --outdated`；現成的指令查不到的（Docker 映像、.NET 的工具）才自己寫。
  - 已建好的專案不跟著更新：stack 的規範、骨架與版號在 init 時複製進專案並固定，plugin 更新只帶來新的 skill。

## plugin 與產品專案

- SpecForge 是 Claude Code plugin：產品專案安裝後取得 skill；框架修正後，專案更新 plugin 即可。
- 產品專案裡只放產品自己的東西：`specs/`、`services/`、`apps/`、`packages/`、`.claude/constitution/`，以及 init 產生的 `.claude/rules/`（stack 規範）與 `.claude/settings.json`（受保護骨架的權限規則）。
- init：固定的工作由 `skills/init/scripts/init.ts` 做，SKILL.md 只負責問使用者。
  - 一開始就檢查所有工具，包括每個 stack 自己的，缺任何一項就停並給安裝方式；just 是必要工具。
  - 問專案名稱，和每一端用哪個 stack：選項從 `stacks/` 列出，只列名稱，不說明差別、不推薦，只有一種的直接用。使用者說「你決定」也請他自己選。選了什麼寫進 `techstack.md`。
  - 沒建好的不算專案：`techstack.md` 在全部檢查通過後才寫，`/specify`、`/build` 不會誤用。再跑一次會先清掉上次自己寫的檔案，從頭重來，不動使用者的檔案；刪之前在確認時寫明。
  - 完成標準：共用層與各 stack 的 `verify` 全部通過（`just check` 跑同一份）；會計數的檢查至少 1 個通過，0 個算失敗。
  - 目錄原本不是 git repo 時，`git init` 並建第一個 commit：`/build` 要用 git diff 算規格改了什麼。

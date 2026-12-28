# 定案

使用者同意過的做法。照這份做；要改先問使用者，同意了就直接改寫這裡。

- 寫的是要做成的樣子，不代表已經做好。還沒做到的只列在 `plan.md`。
- skill 的每一步看 `skills/`，`stacks/` 的每個欄位看 `stacks/registry.ts`，這裡不重寫。

## 原則

1. **能用現成工具就不自己寫。** 新增任何依賴（套件、MCP、腳本），都要讓專案少維護東西。
2. **真相只有一份。** 長期的規格只在 `specs/truth/`。每一輪的工作文件做完就不再維護，但留在 git、不刪檔。
3. **需求問題問使用者，技術問題 AI 自己決定並說明。** 技術問題只有兩種要問：缺技術（見「/discuss-requirements」）和規格結構變更。
4. **skill 不碰技術。** skill 只認得端、`specs/truth/`、`techstack.md` 和 `just` 指令，不寫技術名稱、工具或版號，`new-project` 也一樣。所以加一個 stack 不必改 skill。
5. **每份規格都有東西把關。** 能用機器檢查的交給程式，不能的由使用者（見「規格」的表）。
6. **用最少的內容把 AI 導到對的路。** 使用者不讀程式、只操作成品，所以假綠是最大的風險。
   - 硬性約束只放在產品上（lint、架構測試、打真實環境的測試），不檢查 AI 寫的中間文件。
   - 規則互相衝突時先刪或併，不加新的。規則要寫到照最省事的方式做，結果也是對的。
   - 固定、可重現的工作交給腳本，要判斷的才交給 AI。
7. **模板只放每個系統都會用到的。** 資安、錯誤與追蹤、維運、設定與時間、資料與契約的慣例、網頁的錯誤處理和取資料，直接寫進模板，用測試或 lint 把關。
   - 只有部分系統需要的，等第一個需要的功能出現，才由使用者用 `upgrade-stacks` 加進來。現在刻意不放的：背景工作、OpenTelemetry 匯出、冪等鍵、API 版本、功能旗標、多租戶、操作紀錄、多語系、軟刪除、金額、cursor 分頁的程式。
   - 每個系統都要、但得先由使用者決定的（例如部署），先問使用者。
   - 隨業務增加的東西（endpoint、服務註冊、資料表）靠資料夾結構自動掛上，不用註解標記插槽。
8. **stack 規範不重複模板和工具。** lint 或骨架已經擋下的不再寫；骨架做好的事只寫一行「已做 X（在哪個檔案），功能裡不要再做」。骨架的註解只在不寫會被改壞的地方留一行原因。
9. **可以調整的參數只有一個地方管。** API 的限制寫在契約，程式照契約讀。執行環境的設定走環境變數，有預設值，不合法就拒絕啟動。
10. **模板用平台原生的現代寫法。** 不自造機制，選之前先查 Context7。
11. **只管風格的 lint 是刻意的。** 產出的程式要像嚴謹的工程師手寫的，不為了少摩擦拿掉。

## 規格

都在產品專案裡：

| 文件 | 位置 | 使用者審嗎 | 靠什麼把關 |
| --- | --- | --- | --- |
| 驗收 Gherkin、UI 雛形 | `specs/plans/NNN-<slug>/` | 每一輪審一次 | 使用者 |
| 做到哪裡 `tasks.md` | `specs/plans/NNN-<slug>/` | 不審 | 只由 `/build-product` 的腳本改 |
| 介面 Gherkin、`dsl.md` | `specs/truth/features/<端>/` | 不審 | 稽核腳本（每一句對到 DSL、規則的標題和審過的一樣）、另一個 Claude 審測試、測試 |
| API 契約（OpenAPI） | `specs/truth/contracts/` | 只確認規格結構變更 | 契約 lint、從契約產生的程式、型別檢查 |
| 資料模型（DBML） | `specs/truth/data/` | 只確認規格結構變更 | 測試會驗資料庫的狀態 |
| 用了哪些技術 `techstack.md` | `specs/truth/` | 不審 | `new-project` 寫好之後不改 |
| 資安基線（Gherkin） | `specs/baseline/` | 不審 | 受保護，改之前要使用者同意 |

- Gherkin 有兩種：**驗收 Gherkin** 給使用者審，不會執行；**介面 Gherkin** 是 AI 照它替每一端寫的，測試跑的是這一種。
- 介面 Gherkin 的每一句，恰好對應 `dsl.md` 的一句，寫明怎麼做、檢查什麼。檢查要同時驗回應和存下來的資料，被拒絕的請求要驗資料沒被動到。
- 改資料結構一律先改 DBML 再改程式，做到一半發現要改也一樣。不比對 DBML 和資料庫：會影響行為的資料規則，測試已經會驗。真的常常不一致，就改成從 DBML 產生資料表的程式。
- 設計資料和 API 時，技術的限制只看 `techstack.md`（不寫版號），不看 stack 規範，不遷就某一個 stack。
- 產品專案自己的規範（專案規範）寫在 `.claude/constitution/`，不改 `.claude/rules/` 的 stack 規範。兩者不一樣時照專案規範。
- 不畫 activity、sequence、state、class 這類行為圖。

## 使用者流程

使用者的選單只有三個指令：

| 指令 | 做什麼 | 使用者要做的 |
| --- | --- | --- |
| `/new-project` | 建立產品專案，一個專案跑一次 | 回答名稱和技術，確認一次 |
| `/discuss-requirements` | 問清楚需求 → 驗收 Gherkin → 有畫面就畫 UI 雛形 | 回答問題，最後審一次 |
| `/build-product` | 設計資料和 API → 介面 Gherkin 與 DSL → 一端一端做：測試先紅、另一個 Claude 審測試、寫程式 → 畫面和雛形比 → `just check` 全綠、commit、回報 | 開工時最多停 2 次，做完操作成品 |

### /discuss-requirements

- 一輪最多 5 個故事。一個故事是一段使用者做得完、看得到結果的事。超過就先問這一輪做哪幾個，其他的寫進「不做」，留到下一輪。
- 問到哪裡停由使用者決定，總題數不限。每次列出還可以問的題目和不問會怎麼做，使用者挑要問的，一次最多細問 3 題。AI 不自己說需求清楚了。
- 使用者說清楚的才寫成規則。沒講到、說得模糊或前後矛盾的，在驗收 Gherkin 用註解標成「待確認：」，使用者回答或說停之後才寫成規則。
- 沒挑來問的，停了之後照建議寫成規則，審的時候列出來，不當成使用者說過的。
- 使用者不會主動講的情況也列成題目，例如兩個人同時改同一筆。使用者沒提到的功能當作這次不做。
- 技術、畫面和文字的細節由 AI 決定，審的時候列出來。
- 缺技術：需求要用 `techstack.md` 沒有的技術時，不照單全收，停下來問使用者：改用現有的做，還是先加進 `stacks/`、再建新的專案。
- 需求只寫在驗收 Gherkin，不另外寫規格檔，也不存使用者的原話：寫兩份就要改兩遍，使用者又只審一份。
- UI 雛形在 `/discuss-requirements` 畫。每一輪都是完整的一份，沒改到的畫面也在，瀏覽器打開就能點。`/build-product` 只在雛形做不到驗收 Gherkin 時改它（「中途和事後要改」）。
- 審完要改就直接回覆。可以了就開新對話用 `/build-product`，它只讀檔案，不需要前面的對話。

### /build-product

- 起點：開工先把審過的規格存成 commit。這一輪改了什麼，一律用 git 和起點比，不手寫紀錄。
- 順序：先把新的資料模型和契約接上程式（資料表、migration），再一端一端做，先 `core`。資料表沒做，測試編譯不過；web 的測試要打真的 core。
- 功能的測試驗不到長相，所以 web 的每一題結束時，用電腦和手機的寬度各拍一張；改到的畫面做完後，和雛形比一次。
- 中斷後再跑：先重跑打勾的 feature，再從第一行沒做完的接著做。
- 全綠後自動 commit、不 push。
- 完成報告也列出有已知漏洞的套件和有風險的 migration，只列出，不讓檢查變紅。
- 不用 `allowed-tools` 放行自己的腳本：改成建議使用者用自動模式開 Claude Code。
- 不做：每一句 DSL 各開一個 subagent、每種文件各一道審查、研究或系統分析這類中間文件。

### 規格結構變更

API 和資料設計平常不給使用者審，靠測試把關。但新增資料表，和會動到舊資料或舊用法的改變，動手前要先給使用者確認白話摘要和實際的 diff。不然 AI 可能為了讓測試通過而改掉資料結構：測試全綠，模型卻是歪的。

- 哪些要確認、哪些不用，清單只寫在 `skills/build-product/rules/structure-change.md`。改清單也要先問使用者。
- 設計時發現驗收 Gherkin 沒寫、該由使用者決定的事，最多讓使用者停 2 次：
  1. 問一次：先標出來，不替使用者決定，也不找到一件就停一次。資料和 API 都設計完才一次問完，有幾件都列在同一則，不受「一次最多 3 題」限制。
  2. 確認一次：使用者回答的寫成規則、補進設計，和規格結構變更放在同一則給使用者確認。這些規則不另外再審。
- 設計做完之後又找到沒寫的事，或又碰到規格結構變更，也照這樣問和確認。

### 中途和事後要改

| 情況 | 做法 |
| --- | --- |
| 審完、還沒 `/build-product`，想改 | 直接回覆或再打 `/discuss-requirements`，修訂同一輪，再審一次，只看改了什麼 |
| `/build-product` 途中，一般的技術問題 | 不停、不問，選最小、最容易改回來的做法，寫進完成報告 |
| `/build-product` 途中，介面 Gherkin、DSL 或資料結構有問題 | 交回負責的 skill 改。不動使用者審過的驗收 Gherkin，也不在程式裡偷偷繞過 |
| 雛形做不到審過的驗收 Gherkin，做到一半發現和使用者試用才發現都一樣 | 驗收 Gherkin 算數，因為雛形的版面是 AI 選的。`/build-product` 先改雛形，再補測試、修程式。改成怎樣不用問、不用再審，寫進完成報告 |
| `/build-product` 途中，要改驗收 Gherkin，或缺技術，或因為別的原因要改雛形 | 停下來問使用者 → 改 → 給使用者看差異、確認 → 從受影響的那一步接著做。驗收 Gherkin 沒寫到的照「規格結構變更」 |
| 成品和審過的不一樣 | 跟 `/build-product` 說。先補測試，讓它因為這件事變紅，再修程式。只是樣子和雛形不一樣的，照雛形改，不用先補測試 |
| 審過的規則都做到了，但使用者不想要，或審過的沒提到 | 是改需求：`/build-product` 直接接到 `/discuss-requirements`，開新的一輪，第一則回覆就告訴使用者這算改需求、成品還沒改。和成品的問題一起說的，先修成品再談 |
| 做完後想改 | 再打 `/discuss-requirements`，開新的一輪。`/build-product` 只做有變的部分，原本的測試要維持全綠 |

`/discuss-requirements` 看最新一輪的 `tasks.md`：全部打勾就開新的一輪，不然就修訂同一輪。

## skill

- 一共 11 個，一個只負責一件事，要改那件事只動那一個：
  - `new-project`、`discuss-requirements`、`build-product`：使用者直接用的，在主對話執行，只有它們跟使用者說話。
  - `discuss-requirements` 叫的：`write-acceptance-rules`、`draw-prototype`。
  - `build-product` 叫的：`design-database`、`design-api`、`write-test-scenarios`、`write-test-code`、`review-tests`、`write-product-code`。
- 被叫的 8 個各在自己的新對話執行，看不到主對話，只靠檔案交接。發現沒說清楚的，標在檔案裡或寫進回報，由 `discuss-requirements`、`build-product` 去問使用者。
- 被叫的 8 個不出現在選單，description 也寫明只給別的 skill 叫：Claude 直接叫到它們，就會跳過使用者的審查。`new-project` 只能由使用者打指令；`discuss-requirements`、`build-product` 可以由 Claude 自己啟用。
- 寫法一律照 `write-skill/`：主檔只寫步驟，規定做到那一步才載入。
- 憲法是每個 skill 都要守的規定，只改 `write-skill/rules/shared/constitution.md`，再原樣複製到 `shared-rules/` 和 `upgrade-stacks`。它和產品專案的 `.claude/constitution/` 是兩回事，那裡放的是專案規範。
- `SKILL.md` 開頭的「摘要不算讀過檔案，從第一個 Phase 重新開始」不能拿掉：對話壓縮後，AI 會把摘要提到的檔案當成讀過了。
- `tasks.md` 只由 `skills/build-product/scripts/tasks.ts` 改，AI 只判斷做好了沒、哪裡要重做：AI 自己改會漏掉要重做的測試。要做哪幾行、什麼順序，寫在 `skills/build-product/templates/tasks.md`。
- 每一行只告訴被叫的 skill 還沒做的，和使用者決定過的：連做完的也寫，它會再做一次。

## 驗證關卡

產品專案裡，`/build-product` 一定要過的：

1. 每個任務做完，跑相關的測試、型別檢查、編譯和 lint，沒過不能打勾。
2. 測試先紅，而且是因為產品還沒做到才紅，才能寫程式。寫測試時看過就好；還沒寫過程式的 feature，動手前不再跑一次，因為那時什麼題目都會紅，抓不到假綠。
3. 一端的測試寫完，先由另一個 Claude 審過才寫程式：有沒有照 DSL 驗，驗收規則有沒有漏掉或走樣，產品漏做或做一半時測試會不會紅。長相不審，做完畫面會和雛形比，但使用者眼前看不到的要審。補過之後再審，只看上次找到的改好了沒，不再找別種做錯。
4. 程式要做出規則本身，不是讓例子剛好通過：不寫死、不放寬測試、不假造自己的程式或資料庫。
5. 變綠之後，對照 stack 規範和 SOLID 整理程式。
6. 最後 `just check` 全綠。

- 同一個問題改 3 次還沒好：測試的漏洞寫進完成報告、接著往下做，其他的停下來告訴使用者。
- 受保護的檔案（資安、lint、架構測試、基線等），AI 要改先說明原因、由使用者同意；加套件、升套件的指令也一樣。程式碼不能用註解關掉 lint。
- 不採用：自訂 ESLint 規則（設定內建的規則不算）、mutation testing、每一步都跑的多層 eval、獨立的程式碼品質審查。怎麼抓假綠還沒定（`plan.md`「待決定」），到時這一條也一起重新看。

## 架構與技術

- 單一服務，VSA（Vertical Slice Architecture）。
- 一個產品專案就是一個 git repo。放在別的 repo 的子資料夾時，`new-project` 不建，`/build-product` 停下來請使用者搬出去：改了什麼是用 git 比的，放在裡面會比錯，最後的 commit 也會存到那個 repo 的其他檔案。
- 每個產品專案一定有 `core`：全部的業務邏輯、資料庫和契約。前端 `web`、`mobile` 可以複選，至少一個。
- 技術：core 用 .NET（Minimal API）或 Hono（Node），web 用 Next.js，mobile 用 Expo／React Native。
- 每一端各有自己的介面 Gherkin 與 DSL，寫法都一樣、不綁技術，只有執行它們的測試程式隨 stack 不同。
- 換技術：規格是設計圖，stack 只是照圖實作。技術在建立專案時選定，同一個專案裡不切換。要換，就拿同一份規格（`specs/truth/` 和最新的 UI 雛形）用新的 stack 重做，不做遷移工具。
- 資料夾 `services/core`、`apps/web`、`apps/mobile`、`packages/*`、`specs/truth/` 不隨技術改變。
- 契約 `specs/truth/contracts/openapi.yaml` 是端和端之間唯一的約定。傳的資料形狀一律從它產生，不手寫，也不放進 `packages/shared`。前端呼叫 core 只用產生的 client，lint 擋自己發請求的寫法。
- 做 BFF 之前，web 沒有自己的 API：瀏覽器和 web 伺服器都直接呼叫 core，不寫 Server Actions 和 route handler。做了之後，route handler 只給 BFF 用，Server Actions 一樣不寫。
- 每個系統都一樣的設計慣例（PostgreSQL、UUID v7、ProblemDetails、分頁、時間等），寫在 `stacks/shared/project/techstack.template.md`。
- 測試打真的環境：core 用真的 PostgreSQL，web 打真的 core，不假造回應。
- .NET 的 API 不開 `InvariantGlobalization`：測試讀 zh-TW 的 feature 要文化資料，正式程式和測試的設定不同的話，測試是綠的、上線才壞。
- 登入：
  - 模板只預留 core 驗 JWT：只驗章、不自己發 token，測試用對稱的 dev key 簽假的；401／403 有固定的出口。角色與權限做到時再定。
  - 真正的登入優先用外部的登入服務，用哪一家由使用者用 `upgrade-stacks` 決定。core 只用現成的函式庫驗 token、做業務上的授權，不存密碼、不自己寫加密。有成本或資料落地的需求，才改用成熟的自架方案。
  - web 會有 BFF（web 自己的一層薄伺服器），和真正的登入一起做，在那之前不加：只做轉接、登入 session 和彙整呼叫，不放業務規則、不碰資料庫、不算一個端。mobile 要不要也有，到時一起定。
- 腳本一律 TypeScript，由 Node 直接執行、不建置。唯一的例外是 ESLint 設定那一行 `.mjs` 轉接：改成 `.ts` 就得多裝 `jiti` 或開實驗旗標。
- TypeScript 用 Biome 排版、ESLint 管架構，兩套都留。

## stack 與版本

- `stacks/` 就是選項的清單：照固定的格式加一個資料夾，`new-project` 就多一種可以選。只加進這個 repo，做法見 `docs/adding-a-stack.md`；不讀外部的資料夾，使用者也不在產品專案裡擴充。
- 每個專案都適用的放 `stacks/shared/`，語言的寫法放 `stacks/shared/languages/<語言>/`，其他的放 stack 自己的資料夾。兩個 stack 的規則很像也各寫各的，不硬抽成共用。
- 同一端的不同 stack 不必行為一樣，只要都照契約和資安基線。前端會依賴的 core 行為，一律寫進契約或基線；不逐項比對兩個 core。
- 模板寫精確的版號，就是上次實機驗證過的，`new-project` 照抄、不上網查。電腦要裝的工具只寫下限和允許的範圍。
- stack 規範不寫版本差異和語法：寫程式時用 Context7 查專案鎖定的版本。
- `/build-product` 不改任何版本。只有新版才解決得了的問題，停下來提出。
- 更新或加入技術只在使用者要求時做，由使用者在這個 repo 用 `upgrade-stacks`：小更新合成一題，可能不相容、換掉和加入的各自一題；只改 `stacks/`，再做實機驗證。其他時候 AI 不查、也不提新版本。
- 查新版用現成的指令（`pnpm outdated`、`dotnet list package --outdated`），它們查不到的才自己寫。
- 建好的產品專案不跟著更新：模板在建立專案時複製進去就固定了，更新 plugin 只會拿到新的 skill。

## new-project

- 固定的工作由 `skills/new-project/scripts/new-project.ts` 做，skill 只負責問使用者。
- 先檢查放的地方（「架構與技術」）和電腦要裝的工具，有一項不行就停，告訴使用者怎麼處理。
- 問專案名稱，和每一端用哪個 stack。選項列名稱和一句差別，寫明建好之後不能換，不推薦；只有一種的直接用。使用者說「你決定」，就再說一次差在哪裡，請使用者自己選。
- 專案名稱變不出英文代號時由 AI 取一個，確認時可以換。
- 全部檢查通過才寫 `techstack.md`，所以沒建好的專案不會被 `/discuss-requirements`、`/build-product` 誤用。
- 沒建好再跑一次：先清掉上次 `new-project` 產生的檔案和資料夾，從頭重來。後來放進那些資料夾的檔案也會一起刪，其他的不動。

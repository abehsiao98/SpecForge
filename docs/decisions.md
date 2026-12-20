# 定案

現行的定案：照這份做；要改先問使用者，改了就直接改寫這裡（舊說法在 git）。這裡寫定案後的樣子，還沒做到的列在 `plan.md`。讀程式就看得出來的細節不寫在這裡。

## 原則

1. **能用現成工具就不自己寫。** 新增任何依賴（套件、MCP、腳本）都要能讓專案少維護東西；只多一個入口、多一份資訊的不採用。
2. **真相只有一份。** 持久規格放 `specs/truth/`；每輪的工作文件用完即拋：不再維護，但留在 git、不刪檔。
3. **需求問題問使用者，技術問題 AI 自己決定並揭露。** 例外兩種：
   - 會改到 `techstack.md` 的（新的框架、資料庫或外部服務、任何版本變更、需求跟骨架架構衝突），停下來用選擇題問使用者。
   - 規格結構變更，動手前先給使用者確認（見「使用者流程」）。
4. **skill 不碰技術。** 支援哪些 stack 由 stack 模組決定。skill 只認得框架概念：端（core／web／mobile）、`specs/truth/`、`techstack.md` 與 `just` 指令，不出現技術名稱、工具或版號；init 與 hook 也一樣。加一個 stack 不必改 skill。
5. **每份真相都有東西把關。** 能用機器檢查的交給 script，不能的由人：Gherkin＋DSL 由稽核腳本與測試、OpenAPI 由 lint＋產生程式＋型別檢查、資安基線由受保護的基線 Gherkin、`techstack.md` 由使用者，DBML 由「改資料結構一律先改 DBML」與規格結構變更的確認。
6. **用最少的內容把 AI 導到對的路。** 使用者不讀程式、只操作成品，假綠燈是最大的風險。硬性約束只放在產品上（lint、架構測試、打真實環境的測試），不放在流程文件上，也不稽核 AI 寫的中間文件。修衝突先刪或併規則，不加新規則。規則要寫成最省事的做法就是對的做法（例如實作規則本身，不是讓範例資料通過）。固定、可重現的工作交給 script，要判斷的才交給 AI。
7. **模板只放每個系統都會用到的。** 是好做法還不夠，要每個系統都會用到。資安、錯誤與追蹤、維運、設定與時間、資料與契約的慣例、web 的錯誤處理與資料取得，直接寫進 stack 模板，用測試或 lint 把關；模板只寫機制，AI 只填隨業務變動的部分。
   - 只有部分系統需要的，等第一個需要的功能出現，由 `/build` 提出選項。目前不在模板裡的：背景工作（含背景事件處理器）、OpenTelemetry 匯出、冪等鍵、API 版本、功能旗標、多租戶、操作紀錄、多語系、軟刪除、金額、cursor 分頁的程式（格式已寫在 `techstack.md`）。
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
  - `data/`：DBML，資料模型唯一的真相。需求改了就重跑流程，data-plan 先改 DBML，程式照著改；實作途中發現資料結構要改，一律回 data-plan 先改 DBML，不直接改程式。不做 DBML 與資料庫的比對：會影響行為的資料規則本來就是驗收情境，測試會驗資料庫狀態；比對容易假紅燈，又要維護。真的出現不一致，改由 script 從 DBML 產生資料表程式（DBML → SQL → 暫時的資料庫 → ORM 自己的反向工程工具），不做事後比對。
  - `techstack.md`：用了哪些技術，不寫版號。設計階段（data-plan、api-plan）要知道的限制都跟選哪個 stack 無關（例如 PostgreSQL、UUID v7、ProblemDetails、契約與資料的慣例、業務時區），寫在這裡；設計階段不讀 stack 規範，設計不遷就某個 stack。
- `specs/plans/NNN-<slug>/`：每輪需求的工作區（spec、驗收 Gherkin、研究、計畫、任務清單、UI 雛形），用完即拋。
- `.claude/constitution/`：這個專案自己的規範。要客製寫在這裡，不改 stack 規範。各 skill 存在才讀。
- `.claude/rules/`：init 複製進來的 stack 規範，依路徑自動載入，跟骨架、版號一起固定。寫 code 時先讀 `techstack.md`，stack 規範依路徑自動載入，最後讀 constitution（專案規範優先）。

| 文件 | 誰寫 | 使用者審嗎 |
| --- | --- | --- |
| `spec.md` | AI（依使用者描述與問答） | 不審；只看對話中的摘要 |
| 驗收 Gherkin、UI 雛形 | AI | 審 |
| 介面 Gherkin、`dsl.md` | AI | 不審 |
| OpenAPI、DBML | AI | 平常不審；規格結構變更動手前確認 diff |
| 程式碼、測試 | AI | 不審；使用者只操作成品 |

不畫 activity、sequence、state、class 等行為圖。

**Gherkin＋DSL**
- 每個 Gherkin 句型對應恰好一列 `dsl.md`：DSL 句型、Gherkin 參數、Data Table 參數、預設參數、實作語意。稽核腳本檢查每個 step 恰好對應一列（0 列＝漏、超過 1 列＝重複），每一端各跑一次。
- 實作語意同時驗回應與權威狀態（資料庫或 store 的真實狀態）；失敗的請求要驗狀態沒被污染。
- 權威狀態寫到業務物件層級（例如「訂單與庫存未被污染」），不綁 DBML 欄位；欄位由 AI 寫 step 時對照 `specs/truth/data/` 決定。
- 模組專屬的句型放 `<端>/<模組>/dsl.md`；完全相同且跨模組共用的才放 `<端>/dsl.md`。同一句型只有一個位置。

## 使用者流程

使用者的 `/` 選單只有 `/specify`、`/build`，加上專案開始時跑一次的 `init`。

| 指令 | AI 做什麼 | 使用者審什麼 |
| --- | --- | --- |
| `/specify` | 問答釐清需求（含與 `techstack.md` 的衝突檢查）→ `spec.md` → 驗收 Gherkin → 有畫面時加做靜態 UI 雛形 | 一次：對話中的摘要＋驗收 Gherkin＋UI 雛形 |
| `/build` | 技術研究 → 系統分析 → API 與資料設計 → 介面 Gherkin 與 DSL（含稽核）→ 任務清單 → 紅／綠／重構，一路到 `just check` 全綠 | 操作成品；規格結構變更動手前確認 diff |

**/specify**
- 需求夾帶技術決定且與 `techstack.md` 衝突（例如要存 LocalStorage，但 techstack 有後端與資料庫）時，先問使用者，不照單全收。
- `spec.md` 只寫故事、規則與邊界、關鍵實體，不寫 Given/When/Then；驗收範例只在 Gherkin 出現一次，同一內容不審兩次（aixbdd 先審 spec、再審 Gherkin 的兩次審查是為 PM／RD 分工設計的，不適用單人使用）。
- 摘要在對話中產生、不存檔：做什麼、不做什麼、哪些情況會被拒絕，10 行以內。
- 驗收 Gherkin 的 Example 盡量一個只驗一條規則，粗看也能一眼看懂。
- spec 的需求檢查清單由 AI 自檢，不給使用者審。
- UI 雛形只在 `/specify` 做，輸入是 spec、驗收 Gherkin 與既有的 truth。

**規格結構變更要先確認。** API 與資料設計平常不給使用者審，由測試全綠保證行為；但下列變更動手實作前，先列出白話摘要與 DBML、契約的實際 diff 給使用者確認。否則 AI 可能為了讓測試通過改掉 schema：測試全綠，但模型建歪。
- 資料：新增資料表；刪表、刪欄位、改型別、改名；選填改必填；既有的表新增必填欄位（後兩種要替舊資料補值，補什麼是業務決定）。新增選填欄位、加索引不算。
- 契約：刪除或改名 endpoint 與欄位、改型別、請求欄位從選填改必填、刪 enum 值。新增 endpoint 與選填欄位不算。body 欄位照 OpenAPI 的自然語意（該必填的列進 `required`），所以看 `required` 清單，不看能不能送 null。
- 時機：API 與資料設計做完、寫介面 Gherkin 前停一次；實作途中又碰到也停。
- 其餘由 AI 改、測試把關。`/build` 收尾時用白話列出這一輪改了哪些規格；同一份報告也列出有已知漏洞的套件（`just audit`）與這一輪有風險的 migration（`just migration-report <起點>`），只列出、不讓檢查變紅。

**迭代**

| 情況 | 做法 |
| --- | --- |
| 開工前想改（審完 `/specify`、還沒 `/build`） | 再打 `/specify`，修訂同一輪：回寫並清理矛盾，同步更新驗收 Gherkin 與 UI 雛形；修完一樣審一次（只看差異）。 |
| 實作途中發現問題 | 分三級。① 一般技術缺口：不停、不問，選最小、最可逆的方案並揭露風險；會改到 `techstack.md` 的不算，停下來問。② 介面 Gherkin／DSL 矛盾或無法唯一落地，或資料結構要改：交回上游（dsl-refine、data-plan）修正，不動使用者審過的驗收 Gherkin，也不在程式裡偷偷吸收；是規格結構變更就先確認 diff。③ 需要改驗收 Gherkin（需求本身有問題）或缺 UI 雛形：停下來問使用者 → 改 spec 與驗收 Gherkin → 給使用者看差異、確認後，從受影響的步驟接著跑。 |
| 做完後想改 | 再打 `/specify`，開新的一輪（002、003…），舊的留作歷史；`/build` 只做有變動的部分，既有測試維持全綠。 |

`/specify` 看最新一輪的 `/build` 有沒有完成（任務清單全部打勾且全綠）來決定修訂同一輪或開新一輪。

**skill**
- 共 13 支。`/specify` ← write-spec、spec-by-example、ui-plan；`/build` ← technical-research、system-analysis、api-plan、data-plan、dsl-refine、implement；另有 init 與 constitution（保留但少用，改專案規範時才用）。釐清問題的做法是 `_shared` 的一份文件，由需要的 skill 自己照著問，不是一支 skill。
- 除了 `/specify`、`/build`、`init`，其餘設 `user-invocable: false`，由 Claude 自行呼叫；`/specify`、`/build` 維持 Claude 可自動觸發。`init` 加 `disable-model-invocation: true`，只能由使用者打 `/specforge:init`（它會建立整個專案骨架）；`scripts/check-skills.ts` 只放行 `init` 帶這個欄位。
- `/build` 開始時記下 base commit，truth 改了什麼一律用 `git diff <base> -- specs/truth` 計算，不手寫紀錄；續跑看 diff 與測試結果，不看勾選。任務清單每個 feature 檔一行（紅 → 綠 → 重構），最後一行跑全部測試。
- `/build` 鏈的 skill 做完回報給呼叫它的 skill，不直接對使用者，也不改其他階段的產物。
- 寫法照 `docs/skill-template.md` 的兩種版型（worker、入口）。不採用「主檔只做導航、只留四塊」：要重寫所有 SOP、風險高且看不出收益。

## 驗證關卡（產品專案裡）

1. 機器檢查：每個任務完成時跑相關的測試、型別、編譯、lint 與契約 lint；沒過不能打勾。改到契約時，plugin 的 hook 自動跑契約 lint 並重產契約的程式。
2. 測試先正確地紅：紅的原因必須是 assertion 失敗或產品行為不對，才能寫產品碼。
3. 測試寫完、寫產品碼前，另開一個 Claude 審「測試是否照 DSL」（含權威狀態），整輪審一次，有問題就修到零問題。
4. 最小程式是實作規則本身，不是讓這一筆範例通過：不寫死、不放寬斷言、不 mock 自己的程式或資料庫、不加用不到的抽象層。
5. 轉綠後 refactor：產品碼對照該端的 stack 規範與 VSA／SOLID 整理。
6. `/build` 最後一步是 `just check` 全綠（各端的 lint、型別檢查、架構測試與 BDD 測試，由 init 依所選 stack 產生）。

- 受保護骨架：各 stack 列出受保護的路徑（資安骨架、lint 設定、架構測試、資安基線），init 寫進專案 `.claude/settings.json` 的 `ask` 規則，AI 要改先說明原因、由使用者確認。加套件、升套件的指令也列進 `ask`。程式碼不能用註解關掉 lint 規則。
- 不採用：自訂 ESLint 規則（用內建規則的設定擋特定寫法不算）、mutation testing、每步都跑的多層 eval、獨立的程式碼品質審查。
- 已知風險：refactor 由寫 code 的同一個 Claude 做，可能有相同盲點；品質不足再加獨立審查。

## 架構與技術

- 單一服務，VSA（Vertical Slice Architecture）。
- 端：`core`（必有：全部領域邏輯、資料庫與權威契約）、`web`、`mobile`。選 stack 與 BDD 都以端為單位；Gherkin 與 DSL 全端共用，只有 step 綁定與 runner 隨端不同。目前 init 一律產出所有已有 stack 的端，使用者只選 core。
- 框架擁有「框」：`services/core`、`apps/web`、`apps/mobile`、`packages/*`、`specs/truth/` 不隨技術改變；stack 只決定自己槽位裡的結構。core 選 .NET 時，.NET solution 與 pnpm workspace 並存，只靠契約產生的程式銜接。
- core：Node（Hono）或 .NET（Minimal API），init 時選定後固定；init 只列兩者的說明、不推薦。換語言就從 Gherkin＋DSL 重新產生，不預先做遷移機制。web：Next.js。mobile：Expo／React Native。
- 契約：`specs/truth/contracts/openapi.yaml` 是唯一的權威契約。過線的資料形狀（DTO、enum、ProblemDetails）一律由契約產生，不手寫，也不放進 `packages/shared`。web 呼叫後端只用契約產生的 client，位址由環境變數設定；lint 擋自己發請求的寫法。
- web 不經自己的伺服器轉接，瀏覽器直連 core。呼叫後端只有一條路：不寫 Server Actions 與 route handler；web 要不要有自己的伺服器層，跟真正的登入一起定。
- BFF（可選）：多客戶端或需要客戶端專屬調整時，web／mobile 才各自加一層薄 BFF，只做轉接（調整回應形狀、登入 session、彙整呼叫），不含領域規則、不碰資料庫。BFF 不自成 BDD 端，由 UI E2E 與 core E2E 前後夾住。
- `packages/shared`：純 TS 的共用 util（`Result`、`assert`、`ValueOf`）。
- 資料庫 PostgreSQL；主鍵 UUID v7，原生產生；錯誤格式 ProblemDetails（RFC 9457），所有端一致。
- 開發環境：`compose.yaml` 提供開發用的 `db`（保留資料，只開給本機）與測試用的 `db-test`（tmpfs）；`just dev` 起資料庫與各端的開發伺服器，是使用者驗收成品的入口。
- migration：一律以 `just migration <名稱>` 產生；開發環境啟動時套用，測試也從 migration 建資料庫。改了資料模型沒產 migration，測試就紅。
- 測試：core 用 Gherkin＋DSL，跑真的 PostgreSQL（Testcontainers）；web 用 playwright-bdd 打真的 core（`just core-for-tests`），不攔截請求，每個 scenario 前清空資料表，一次只跑一個；mobile 的測試工具未定。
- 登入：core 的模板預留 JWT Bearer 驗證：只驗章、不自發 token，測試用對稱的 dev key 簽假 token；401／403 有固定出口。角色與權限之後做到時再定。
  - 真正的登入優先用外部託管的 IdP（不點名 vendor）：core 只用現成函式庫對 JWKS 驗章，不自發 token、不存密碼、不自刻 JWT 密碼學；有掌控、成本或資料落地的需求才改用成熟的自架方案。互動登入（OIDC）與 session 由 BFF 負責，core 只驗 token 與做領域授權；web 要不要因此加 BFF，跟真正的登入一起定。具體的 IdP 與套件屬於新技術，由 `/build` 提出選項、使用者決定。
- .NET 的 API 與測試是兩個專案、一個 solution。API 不開 `InvariantGlobalization`：測試讀 zh-TW 的 feature 要文化資料，正式程式與測試要用同一種文化設定，否則測試綠、上線壞。
- 工具鏈：所有腳本（含 plugin 的 hook 與 `scripts/`）一律 TypeScript，由 Node 直接執行，不建置、不用 JavaScript 或 Python。ESLint 設定唯一的例外是一行 `.mjs` 轉接（`export { default } from './eslint.rules.ts'`），不加 `jiti` 或實驗旗標。Node 直接執行的 TS 開 `erasableSyntaxOnly`。TypeScript 用 Biome 排版、ESLint 管架構，兩套都留。

## stack 與版本

- `stacks/` 就是 registry（結構見 `stacks/registry.ts` 開頭）。新增 stack 是維護者在這個 repo 的工作，步驟與合格條件見 `docs/adding-a-stack.md`；使用者不在自己的專案裡擴充。init 只剩通用流程，plugin 的 hook 只呼叫 `just` 指令。
- 共用層放不管選哪個 stack 都適用的，依領域分資料夾，每個領域自己寫它保護哪些檔案、需要哪些工具與指令。語言的寫法規範與檢查它的設定放 `languages/<語言>/`：規則是框架選的，但適用範圍是語言、跟 stack 無關；stack 與領域宣告自己用了哪些語言，init 只複製用到的。
- stack 只放這個 stack 特有的做法與範例。兩個 stack 有相似的規則也各寫各的、各附自己的範例，不硬抽成共用；只有概念層、每個專案都用到的（資安、契約、基線）放共用層。規格放共用層、跑規格的程式放 stack：基線的 feature 只有一份，各 stack 自己寫步驟。
- 不追求對稱，只守邊界：同一端的不同 stack 不必行為一致，只對齊契約與資安基線。用戶端（web、mobile）依賴的 core 行為一律寫進契約或資安基線；不做兩個 core 的逐項比對或比對工具，也不為了跟另一個 core 一樣而改。
- 版本：
  - stack 模組寫精確版號，就是上次實機驗證過的版本；init 照抄，不上網查。使用者電腦上要裝的工具（Node、.NET SDK）只寫下限與允許的範圍。`/build` 途中才裝的套件也由 stack 事先列出、寫死版本。
  - 專案裡版號只在一份清單：npm 是 pnpm catalog（strict），.NET 是 Central Package Management（工具在 `.config/dotnet-tools.json`），PostgreSQL 映像在 `compose.yaml`。依賴用精確版號＋lockfile。
  - 寫 code 時用 Context7 查專案鎖定版本的文件；stack 規範只寫骨架與慣例，不寫版本差異或語法地雷。
  - `/build` 進行中不改任何版本，連修 bug 的小版本也不動；遇到只有新版才解決得了的問題，停下來提出。
  - 更新技術只在使用者要時做：使用者在這個 repo 跑 `.claude/skills/upgrade-stacks/`，查新版與更好的替代（要有明確證據），逐項由使用者決定；只改該 stack 的目錄，再建全新專案驗證。其他時候 AI 不查、也不提新版本。
  - 已建好的專案不跟著更新：stack 的規範、骨架與版號在 init 時複製進專案並固定，plugin 更新只帶來新的 skill。

## plugin 與產品專案

- SpecForge 是 Claude Code plugin：產品專案安裝後取得 skill；框架修正後，專案更新 plugin 即可。
- 產品專案裡只放產品自己的東西：`specs/`、`services/`、`apps/`、`packages/`、`.claude/constitution/`，以及 init 產生的 `.claude/rules/`（stack 規範）與 `.claude/settings.json`（受保護骨架的權限規則）。
- init：固定的工作由 `skills/init/scripts/init.ts` 做，SKILL.md 只負責問使用者。
  - 一開始就檢查所有工具，包括每個 stack 自己的，缺任何一項就停並給安裝方式；just 是必要工具。
  - 問 core 用哪個 stack，只列名稱與說明、不推薦，寫進 `techstack.md`。
  - 完成標準：共用層與各 stack 的 `verify` 全部通過（`just check` 跑同一份）；會計數的檢查至少 1 個通過，0 個算失敗。
  - 目錄原本不是 git repo 時，`git init` 並建第一個 commit：`/build` 要用 git diff 算規格改了什麼。

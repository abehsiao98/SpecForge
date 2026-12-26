# 計畫

現在在哪、接下來做什麼、還要使用者決定什麼。計畫只有這一份：要細部步驟時，開工才寫在該項底下，做完連同該項刪掉（結果在程式與 git）。定案在 `decisions.md`，發現的問題在 `feedback.md`。

## 現在在哪

模板（init、.NET 與 Hono 的 core、Next.js 的 web）能用，由 real-run 驗證；`stacks/` 的寫法之後會重新設計，在那之前不改它。

`/specify` 的 3 個 skill 重寫好了，測試也都過了（7 句各 3 次），使用者還沒試跑。`/build` 的 7 個還沒寫，所以現在做得出規格和雛形，做不出成品。

## 順序

1. 重寫 skill（C，下一節）：`/specify` 的 3 個使用者試跑過，才做 `/build` 的 7 個。
2. 第一次整條試跑（E）：`/build` 寫完就跑。排在改 `stacks/` 之前，壞了才分得出是 skill 還是 stack 的問題。
3. `init` 和 `.claude/skills/upgrade-stacks/` 改成 `skill-form-sop/` 的寫法。
4. 重新設計 `stacks/` 的寫法：怎麼寫還沒討論。
5. 其餘的先後還沒定（「待決定」第 3 項）。目前排的是模板收尾（G）→ 更新技術（H）→ mobile。

括號裡的字母是使用者常用的代號；沒列出的字母是已經做完的工作。

## 重寫 skill（C）

照 `decisions.md`「使用者流程」、「skill」與「驗證關卡」，用 `skill-form-sop/` 從頭寫，不拿舊的 skill 當依據。舊的最後一版在 commit `5f1993b`，只有這一節寫明要拿的才去拿。

驗證：靜態檢查，加上每個 skill 自己的測試（要花錢，先問使用者）。real-run 只驗模板、不跑 skill；`/build` 要執行指令，在 Windows 上沒辦法自動測，由 E 驗。

### `/specify` 的 3 個

剩下使用者試跑，用 init 建好的專案在 `C:\specforge-sandbox`。試跑後改了 skill 就再跑測試：使用者同意的額度全部加起來 10 美元，已經用了 6.71 美元。需求單、設計和例子在 `skill-temp/specify-group/`（不進版控），試跑合格就刪掉。

### `/build` 的 7 個

下面是定案沒寫、設計時要納入的做法。

`build`
- 從改到的規則推出會動到哪幾端，不先假設每一端都要改。
- 算規格改了什麼時，新增和刪掉的檔案都要算到（`git diff` 不列還沒 `git add` 的新檔）。這一輪的規格改了、`specs/truth/` 還沒動，也要看得出來，不然改過的需求會被當成做完，測試還是全綠。
- 稽核沒過就叫 `write-interface-gherkin` 改，改 3 次還沒過就告訴使用者。
- 收尾的報告加一段怎麼試：每條驗收規則在成品哪裡操作、會看到什麼，發現不對直接說。
- 使用者說成品不對（`decisions.md`「迭代」）要接得住：`description` 寫到這種說法，第一個 Phase 有這個選項。全部打勾又全綠的時候最容易漏接，只會再回報一次做完。
- 成品不對的可能是更早幾輪做的功能：對照 `specs/truth/features/`，不能只看最新一輪的驗收 Gherkin；最新的 `tasks.md` 沒有那個 feature 就加一行。
- 只改畫面的一輪沒有 Rule，`tasks.md` 也要有一行，不然會被當成沒事做。

`design-data`
- 寫整個系統的資料模型，不是只寫這一輪的；範本照 `techstack.md` 的設計慣例示範。
- 有哪些資料從驗收 Gherkin 的規則推，使用者沒有審過另外的清單。

`design-api`
- 契約拆檔：`openapi.yaml` 只放 `info`、`tags` 和指到各檔的 `$ref`；一組 API 一個 `groups/<組>.yaml`；共用參數放 `components/parameters.yaml`；資料形狀放 `components/schemas/<組>.yaml`，好幾組都用的放 `shared.yaml`。模板和探測（`scripts/probe/`）已經照這樣拆。
- 範本要過得了專案的契約 lint：物件寫 `additionalProperties: false`，字串寫 `minLength` 與 `maxLength`，每個操作寫 `security`。

`write-interface-gherkin`
- 驗收 Gherkin 的說明也要讀：「畫面」、「刪除」寫在 Feature 的說明，「原本」寫在 Rule 的說明，都不是 Rule。
- 一條 Rule 只驗一個結果：只弄壞其中一個結果，這條 Rule 還可能會過，就再拆。
- 驗收 Gherkin 不用 Background 和 Scenario Outline；介面 Gherkin 要不要用、怎麼用，設計時一起定。
- 每一條驗收規則和每一個「什麼沒有變」，至少有一端接住；不多加驗收沒要求的限制。看得到、按得到的由前端接，狀態和契約由 core 接，兩端都有責任的兩端都寫。
- 拿掉一個功能時，別條規則的例子用到它的就換一個例子，規則不動；驗收 Gherkin 不會寫到這種，要自己找。
- 模組照系統已有的功能分，都放不進去才新增，不照這一輪的名稱分。
- 同一句話在兩個地方意思不同，就改寫成兩句看得出差別的。
- DSL 的實作語意：`Given`、`When` 寫怎麼做、哪裡的狀態會變、要記住什麼；`Then` 從回應、權威狀態、再讀一次、另一個人看到的、不該發生的事裡，挑出要驗的。不寫畫面元素的 selector 和儲存用的 key。
- 畫面的 `Then` 不只看文字：「不能按」要確認真的送不出去。
- 錯誤回應只驗契約保證的：狀態碼、ProblemDetails 的 `type`、`errors` 的 key，`Content-Type` 只比媒體類型。驗收 Gherkin 寫出原文的說明文字例外，要驗：那是使用者審過的。
- 模板附的測試句子「現在時間是…」（兩個 core 都已實作）要有對應的 DSL，否則稽核會當成漏寫。
- 稽核腳本和它的測試從 `5f1993b` 的 `skills/gherkin-and-dsl/scripts/` 拿回來，順便簡化：有些寫法只是為了和 Python 原版逐字一致。
- 例子只寫一個精簡的電商例子。

`write-tests`
- 每個 DSL 句子一個 step；這一輪用到、還沒有 step 的舊句子也要補，跑起來沒有找不到的 step。
- 改掉的規則先改測試，刪掉的規則先刪測試，才動產品碼：不留下還在保護舊行為的測試。
- step 只接句子和參數，其他放共用的 helper；照業務概念分檔，不照 feature 檔名。
- `Given` 用最快最穩的方式準備（直接建資料、打 API），不從畫面一步一步操作。

`write-code`
- 先看紅在哪裡才寫，不預做下一個 feature 的東西；刪掉的規則，產品碼也刪。
- 只讀這個 feature 用到的：feature、用到的 DSL、那一組契約、用到的資料表、雛形那一頁。
- web 的 feature 綠了之後，拿畫面對照雛形的那一頁。
- 一個 feature 寫到一半只跑它自己的測試，全部做完才跑整套。要讓 `just test-<端>` 收得下 feature 名稱，等重新設計 stack 時做，在那之前跑整端的測試。

設計時一起評估：
- 開工先 commit 審過的規格，當作這一輪的起點：規格之後有沒有改過，直接用 git 比，`tasks.md` 不用另外記。
- 除了 `build`，其他 skill 都用 `context: fork` 在自己的對話裡跑（加 `background: false` 等它做完）：每個 feature 都從乾淨的對話開始，不會做到後面被壓縮掉規定。
  - 用假 API 測過的（Claude Code 2.1.358）：看不到主對話，主對話會等它的結果；`${CLAUDE_PLUGIN_ROOT}` 會換成實際位置，讀得到 `shared-rules/` 和自己的 `rules/`；參數以「ARGUMENTS: …」附在後面。預設的權限模式下，讀 plugin 的檔案要使用者同意，主對話也一樣。
  - 還沒測成的：讀不讀得到 `.claude/rules/`。官方文件說子對話碰到對應的檔案時會載入，試跑時確認。
  - 在裡面問不到使用者：[ASK] 改成回報給 `build`，「誰決定」的規定也要自己讀，不能靠主對話讀過。

不要做：每條 DSL 各開一個 subagent、每種文件各一道審查，以及研究、系統分析、truth 變更紀錄這些中間文件。

## 第一次整條試跑（E）

重建 `C:\specforge-sandbox`，用 init 建立，以 12-06 第 1 次試跑的同一份待辦清單跑完一輪：init → `/specify` → `/build` → 全綠，再用 `just dev` 實際操作成品。

- 使用者親自回答所有提問與審核。範圍是 .NET core＋web，資料存後端；那份需求寫了要存 LocalStorage，正好驗證 `/specify` 會先問。
- 逐步的 runbook 在 E 開始前寫。
- 記錄：每一步有沒有用、一輪從頭到全綠花多久、停下來問幾次與值不值得問、程式碼品質。
- 觀察：實作途中有沒有繞過 `design-data` 直接改資料結構（DBML 與程式對不上）；受保護骨架、加套件與規格結構變更的確認會不會太常跳出來；`just`、`git` 指令和讀 plugin 檔案的權限詢問會不會太多，太多就由 init 先放行（skill 的 `allowed-tools` 只管到使用者下一次說話為止）；「待決定」裡標「E 時觀察」的項目。
- 跑完讀那次的 session 紀錄：AI 在哪一步重讀、猜測或走回頭路，讀了哪些沒用到的檔案。
- 發現的全部記進 `feedback.md`，由使用者決定哪些修回定案。

## 模板收尾（G）

把每個系統都會用到的固定做法寫進 stack 模板（`decisions.md` 原則 7）。照順序：

1. 修 `feedback.md` 的 F1、F2：修法先列給使用者選。
2. 修 `feedback.md` 的 F3：單獨改、單獨審。
3. 登入預留：照 `decisions.md`「架構與技術」的登入，做 core 的預留。endpoint 若預設要驗章，real-run 的探測要跟著帶 dev token。要加 .NET 的 `Microsoft.AspNetCore.Authentication.JwtBearer`。
4. web 的固定做法（下一節）。要加 `@tanstack/react-form`；TanStack Query 已在 catalog。web 要用登入的 401／403 出口，所以排在登入預留之後。

這兩個套件使用者已確認；做的時候發現用不到就不加，並回報。每一項：改 stack 模組 → 靜態檢查與 `node scripts/real-run.ts` 全綠 → 派 subagent 審查 → commit 到 `main` → push（使用者決定這部分每次 commit 後直接 push）。

### web 的固定做法

- **錯誤頁、載入中與錯誤編號**：`error.tsx`、`global-error.tsx`、`not-found.tsx` 與共用的載入中畫面；錯誤畫面顯示錯誤編號（`traceId`），使用者回報問題時說得出來。連不上 core 時沒有回應，也就沒有編號。web 自己出錯（不是 core 回的錯）時，用 Next 的 `digest` 當編號，web 伺服器的 log 查得到。web 測試遇到未處理的例外也直接失敗，不只 hydration 錯誤。
- **資料一律經 TanStack Query 取**：查詢與 mutation 的設定由 hey-api 從契約產生。不用登入就看得到的頁面（目前是全部頁面）預設在伺服器先用同一份設定取一次，HTML 帶著內容送出，再由瀏覽器接手；之後做 SEO 只要加上新東西（各頁的 `title`、描述與 `sitemap`，由 `/build` 按功能補），不必改既有頁面。伺服器那次失敗時，瀏覽器會再取一次，錯誤畫面一樣顯示得到錯誤編號（Next 在正式環境會藏起伺服器端丟出的錯誤細節）。伺服器先取的頁面一律在請求時才產生（Next 的 `connection()`），`next build` 不會在建置時去打 core；伺服器先取遇到 404 就回真的 404 頁（HTTP 狀態也是 404）。要登入的頁面怎麼取，跟登入一起定。只有查詢重試：4xx 不重試，5xx 與斷線重試；新增、修改、刪除不自動重送（請求可能已經寫進資料庫，冪等鍵不在模板裡）。讓快取失效時用產生的 key 函式、不帶參數（TanStack Query 的 key 是部分比對，一次清掉所有分頁與篩選的組合），lint 擋手寫的 `queryKey` 陣列。
- **列表頁**：分頁與篩選放在網址參數，伺服器先取的那次讀得到，按上一頁也回得去；附共用的分頁元件（照 `techstack.md` 的分頁格式）。
- **`just check` 加 web 的正式建置**：讀網址參數的元件沒包 Suspense、頁面在建置時去打 core，都是 dev 正常、`next build` 才壞（Next 文件明寫 dev 不會報）；`just check` 現在只跑 `next dev` 上的測試，看不到。正式建置的輸出放自己的目錄，不和 dev、測試互搶。
- **呼叫後端只有一條路**：lint 擋 Server Actions 與 route handler。
- **錯誤解析**：ProblemDetails 轉成固定的錯誤種類（欄位錯誤、401、403、404、409、429、5xx／斷線）；回應帶 `errors` 就是欄位錯誤，不管是 400 還是 409（唯一鍵衝突標出欄位時是 409）。401／403 先有固定出口，之後接真正的登入只改這一處。顯示的文字一律用 `detail`（core 寫好給使用者看的文字），web 不自己編，斷線時用固定文字。
- **表單的固定寫法**：送出前去掉文字的前後空白，再用契約產生的 Zod schema 驗證；去掉後是空的選填欄位就不送。送出中停用送出按鈕，避免重複送出。伺服器回的欄位錯誤，key 就是契約的欄位路徑，直接顯示在對應欄位。欄位錯誤以外的錯誤（404、409、429、5xx、斷線）在表單上一個共用的位置顯示 `detail`，附錯誤編號，不讓每張表單各做一套。更新表單帶著讀到的 `version` 送出；版本對不上時，core 的 `detail` 會說明資料已被別人修改、請重新整理。存檔成功後用回應的整筆重設表單（含新的 `version`），連存兩次不會撞到自己。介面預設繁體中文（多語系照舊不放進模板），模板設好 Zod 內建的繁中訊息（`zhTW`）。表單套件用 TanStack Form：直接接受 Zod schema，欄位路徑寫法和錯誤回應的 key 一樣；React Hook Form 要多裝轉接套件，路徑寫法也不同。
- **時間顯示與輸入**：共用元件依業務時區（`techstack.md`）與 `zh-TW` 顯示，時區和語系都寫死，伺服器先產生的頁面和瀏覽器接手後印出的一樣。不依瀏覽器的時區：伺服器不知道瀏覽器在哪個時區，兩邊印出的時間不同，React 會報 hydration 錯誤；部署的伺服器預設語系通常是英文，也一樣對不上。開發機的伺服器與瀏覽器都在台北，測試全綠，部署到 UTC 的伺服器才壞，所以 web 測試的伺服器與瀏覽器改用和業務時區不同的時區，web 測試遇到 hydration 錯誤也直接失敗。只有日期的值維持字串，顯示時不做時區換算；web 也提供依業務時區算的「今天」。輸入也依業務時區：表單輸入的時間（例如「14:00」）由共用函式依業務時區轉成 UTC 再送出，不照瀏覽器的時區。
- **web 的資安**：web 基線加一條「首頁回應帶有資安標頭」（security.md §3、§4），現在只靠 `next.config.ts` 受保護，沒有測試。lint 擋 `dangerouslySetInnerHTML`（shadcn 產生的元件除外），防 XSS。

## 更新技術（H）

E 之後第一次用 `.claude/skills/upgrade-stacks/`，評估兩個先不升的版本：TypeScript 7 要等 typescript-eslint 支援（現在的 peer 範圍擋住），到時一次升，不同時裝兩版；.NET 11 要整個 .NET stack 一起換。

## mobile

Expo／React Native：init 骨架、stack 規範、`features/` 下的 mobile 介面、`write-tests` 的 mobile 測試路徑。mobile E2E 要模擬器，Expo 的 live smoke 由使用者手動跑。

## 待決定

| # | 項目 | 現況 | 何時決定 |
| --- | --- | --- | --- |
| 3 | E 之後的先後 | 目前的順序見「順序」 | E 跑完時 |
| 5 | 驗收 Gherkin 要不要升級成長期保留、可執行的規格 | 留在每輪的 plan，不再維護 | E 時觀察 |
| 6 | 專案規範放哪裡 | 放 `.claude/constitution/`，`/specify`、`/build` 開始時讀，用自然語言請 Claude 改。可以改放 `.claude/rules/`：Claude Code 碰到對應的檔案就自動載入，skill 不用再有讀它的步驟，少一個概念 | 重新設計 stack 的寫法時 |
| 7 | 產品碼 refactor 要不要加獨立的 review subagent | 刻意不做；機器檢查先頂 | E 時觀察，品質不足再加 |
| 9 | mobile 何時加入、用什麼測試工具 | 要支援，還沒做 | E 之後 |
| 10 | skill 的 `allowed-tools` 隔離與模型分級 | `review-tests` 限唯讀；其他 skill 用哪個模型，等 E 看到哪一步慢或貴再定 | E 之後 |
| 12 | UI 品質的視覺閉環（Playwright 截圖＋多模態比對） | 現在讀 `ui/*.html` 與原始碼比對，web 跑 Playwright 功能測試 | UI 品質成痛點時 |
| 13 | 長期發布方式 | 只用 `claude --plugin-dir` 測試；正式要走本機 marketplace 還是 git 託管，未定 | MVP 完成後 |
| 14 | 部署 | 每個要上線的系統都要，要先由使用者決定。要一起定的：CI 與 Dockerfile；正式環境的 migration（現在只在開發環境套用，第一次上線時資料表不會建立）；Hono core 在正式環境怎麼跑（開發與測試期由 Node 直接執行 TS，骨架的 `start` 暫時也直接跑 TS）；在 proxy 後面怎麼拿到真實的 client IP 與追蹤編號（security.md §0），拿到之後限流改成依 IP 計算（現在整台共用一個額度，一個人灌流量就會擋住所有人）；web 伺服器先取資料時，core 看到的是 web 伺服器的 IP，改成依 IP 限流時 web 要把使用者的 IP 帶給 core；web 伺服器呼叫 core 的位址可能和瀏覽器不同（內網位址），現在兩邊共用 `NEXT_PUBLIC_API_BASE_URL`；TLS 與 HSTS；正式環境的映像要不要做漏洞掃描；資料庫備份；log 送到哪裡、出錯時誰會知道；core 前面若放連線池（例如 PgBouncer），Hono 以連線參數送出的 `statement_timeout` 預設會被拒絕連線，到時改由資料庫角色或連線池的設定處理。.NET 從機器的時區資料找業務時區，映像要帶時區資料（Alpine 與 chiseled 映像預設沒有）；缺了 core 會拒絕啟動並說明原因 | E 之後、第一次上線前 |
| 15 | 已建好的專案怎麼升級（stack 的版本、骨架、規範），或拿到 `stacks/` 後來新增的技術 | 不跟著 plugin 更新，`upgrade-stacks` 也不管；升級時照新版本查 Context7、改程式、跑 `just check`。`/specify` 遇到缺技術會停下來，加進 `stacks/` 之後，現有的專案還是拿不到 | 第一次真的要升級，或第一次缺技術時 |
| 16 | dual-BFF | BFF 可選（`decisions.md`） | 依使用者指示 |

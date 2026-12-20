# 計畫

現在在哪、接下來做什麼、還要使用者決定什麼。計畫只有這一份：要細部步驟時，開工才寫在該項底下，做完連同該項刪掉（結果在程式與 git）。定案在 `decisions.md`，發現的問題在 `feedback.md`。

## 現在在哪

框架已寫出：init、`/specify`、`/build` 與內部 skill，以及 .NET 與 Hono 的 core、Next.js 的 web 的模板。模板由 real-run 驗證；skill 的端到端要到 E 才驗。第 1 次試跑（原版 aixbdd）的問題已修進定案。模板收尾做到一半先停，現在要和使用者討論審視 skill 的 skill。

## 順序

1. 審視 skill 的 skill：和使用者討論怎麼做（下一節）。
2. 其餘的先後在那時一起定（「待決定」第 3 項）。目前排的是模板收尾（G）→ pipeline 合併（C）→ 第 2 次試跑（E）→ 更新技術（H）→ E 之後的工作。

括號裡的字母是使用者常用的代號；沒列出的字母是已經做完的工作。

## 審視 skill 的 skill

使用者要一支審視 skill 寫得夠不夠好的 skill（原文在 `intent.md`「下一階段的方向」）。怎麼做還沒定，要和使用者討論的：

- 審哪些：原文是「審視現有專案的 skill」，指這個 repo 的 `skills/`，還是也包含 stack 規範？`intent.md` 的 todo「stack 寫法不夠好懂」還沒有對應的工作。
- 放哪：像 upgrade-stacks 一樣放 `.claude/skills/`、不隨 plugin 出貨，還是放 `skills/`？
- 審視的標準：現在是 `docs/skill-template.md`，但它跟現況與定案都有對不上的地方（還列著 C 要刪的 skill；提到 `STANDARDS.md`，目錄契約裡卻沒有）。skill 的憲法定了以後兩者怎麼分工，憲法要不要隨 plugin 出貨（AI 跑 skill 時要讀它）。
- 「待決定」第 1、2、4 項。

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

## pipeline 合併（C）

讓 skill 符合 `decisions.md` 的「使用者流程」與「驗證關卡」。現在的 skill 還不一樣的地方：

- 18 支併成 13 支：刪 truth-delta；bdd、tasks 併進 implement；gherkin-and-dsl 併進 dsl-refine（稽核腳本跟著搬，驗證指令的路徑一起改）；clarify 的提問程序與版型併進 `_shared/clarify-and-gaps.md`，各 skill 改成照它直接問。
- truth 改了什麼改用 git diff 算：`/build` 開頭記 base commit，續跑看 diff 與測試結果；收尾的白話報告列出這一輪改了哪些規格、`just audit` 與 `just migration-report <base>`。
- `/build` 加規格結構變更的確認（現在沒有任何 skill 在做）。
- 稽核每一端各跑一次（現在整個 `specs/truth/features/` 跑一次）。
- UI 雛形只在 `/specify` 做：system-analysis 不再把 UI 介面交給 ui-plan；`/build` 缺雛形時當成 ③ 處理。
- 各 skill 刪掉停下來問技術問題的條文，只留 techstack 衝突與規格結構變更兩個停點。`_shared` 放一張「誰決定」的表：需求與業務規則問使用者；介面數、模組、API 與資料設計、隨已審驗收而來的修改與刪除、refactor 範圍由 AI 決定並揭露。
- `techstack.md` 只有 init 產生的那一份格式：刪 technical-research 的 `templates/techstack.md`；technical-research 只在需要新技術時提出選項，使用者決定後才增修。
- 實作途中發現資料結構要改，一律回 data-plan 先改 DBML（併入 ② 交回上游）。
- green 的規則換成一句（`decisions.md` 驗證關卡第 4 條）。任務清單縮成每個 feature 檔一行，仍用 `- [ ]`／`- [x]`。拿掉每條 DSL 各開一個 subagent、每類產物各一道 quality gate，以及 Foundational 的「只做／不做」。
- `/build` 鏈的 skill 回報給呼叫它的 skill；`/build` 最後一步改成 `just check` 全綠（現在是跑全部測試）。
- spec 模板縮成三塊（故事、規則與邊界、關鍵實體）。範例只留電商：兩套電商範例樹（spec-by-example 的驗收範例、gherkin-and-dsl 的介面範例）各留一個精簡的小範例，規則裡其他領域的例子改成通用寫法或電商。現有範例的 NFR-002「時間戳採用終端本機時間」不帶過去：時間照 `techstack.md` 的慣例，spec 只寫業務上的時間規則。
- constitution 統一「存在才讀」。
- 模板附的測試句子「現在時間是…」（兩個 core 都已實作）要有對應的 DSL，否則稽核會當成漏寫；DSL 放哪、稽核怎麼認得，做 C 時決定。

要守住的：
- truth-delta 的三個職責都要有新家：原因（收尾的白話報告）、改了哪些語意單元（git diff）、高影響變更的確認（規格結構變更的確認）。
- clarify 改成文件後，問答預算（一輪 1～3 題、整個 session 最多 5 題）與不腦補仍成立；write-spec 的 techstack 衝突提問不受預算限制。
- 三道關卡（先紅後綠、另開 Claude 審測試一次、綠後重構）都還在。
- 續跑不重做已完成的，也不漏未完成的。
- 刪掉停下來問技術問題的條文後，該停的兩處仍會停。

先做 git diff（續跑靠它）與 clarify（影響後面的條文清理）。驗證：靜態檢查（`check-skills.ts` 擋懸空的 skill 與 `_shared` 參照，是刪併 skill 的安全網）、確認剩 13 支、`evals/` 的 scaffold 沒引用被刪的 skill、跑 2 個 eval。real-run 只驗模板、不跑 skill，端到端留給 E。

## 第 2 次試跑（E）

重建 `C:\specforge-sandbox`，用 init 建立，以 todo list 跑完一輪：init → `/specify` → `/build` → 全綠，再用 `just dev` 實際操作成品；另跑 2 個 eval。

- 使用者親自回答所有提問與審核。範圍是 .NET core＋web，需求要包含後端儲存；使用者描述若夾帶衝突的技術決定，正好驗證 `/specify` 的衝突檢查。
- 逐步的 runbook 在 E 開始前寫。
- 記錄：每一步有沒有用、一輪從頭到全綠花多久、停下來問幾次與值不值得問、程式碼品質。
- 觀察：實作途中有沒有繞過 data-plan 直接改資料結構（DBML 與程式對不上）；受保護骨架、加套件與規格結構變更的確認會不會太常跳出來；「待決定」裡標「E 時觀察」的項目。
- 跑完讀那次的 session 紀錄：AI 在哪一步重讀、猜測或走回頭路，讀了哪些沒用到的檔案。
- 發現的全部記進 `feedback.md`，由使用者決定哪些修回定案。

## 更新技術（H）

E 之後第一次用 `.claude/skills/upgrade-stacks/`，評估兩個先不升的版本：TypeScript 7 要等 typescript-eslint 支援（現在的 peer 範圍擋住），到時一次升，不同時裝兩版；.NET 11 要整個 .NET stack 一起換。

## E 之後

- mobile（Expo／React Native）：init 骨架、stack 規範、`features/` 下的 mobile 介面、implement 的 mobile 測試路徑。mobile E2E 要模擬器，Expo 的 live smoke 由使用者手動跑。

## 待決定

| # | 項目 | 現況 | 何時決定 |
| --- | --- | --- | --- |
| 1 | skill 的寫法 | 意圖原文（2026-12-14）寫主檔只做導航、按需載入；2026-12-20 的方向也要主流程＋子 skill 按需載入、所有 skill 遵守同一份憲法。定案是沿用兩種版型、不採用只做導航。決定前照定案 | 討論審視 skill 時 |
| 2 | 步驟的動詞 | 2026-12-20 想討論把 `ref/` 的步驟標記（READ／THINK／WRITE／DELEGATE）的意思寫進憲法；定案是不用標記、步驟用動詞開頭 | 討論審視 skill 時 |
| 3 | 審視 skill 之後的先後 | 目前的順序見「順序」。使用者說過先把驗證做乾淨、記下回饋，再做審視 skill；意圖原文寫 skill 的拆分搭配實戰逐步收斂，pipeline 合併（C，大改 skill）卻排在第 2 次試跑（E）之前 | 討論審視 skill 時 |
| 4 | skill 憲法的名字 | 產品已有 `constitution`（專案規範，`.claude/constitution/`），skill 的憲法要另取名字才不會混淆 | 討論審視 skill 時 |
| 5 | 驗收 Gherkin 要不要升級成長期保留、可執行的規格 | 留在每輪的 plan，不再維護 | E 時觀察 |
| 6 | 使用者怎麼改專案規範（constitution） | 內部 skill、不在選單；先假設用自然語言請 Claude 改 | E 之後 |
| 7 | 產品碼 refactor 要不要加獨立的 review subagent | 刻意不做；機器檢查＋契約 lint hook 先頂 | E 時觀察，品質不足再加 |
| 8 | system-analysis 的 Wave 調度要不要簡化 | 單人、端固定、data→api→ui 近乎固定，卻保留動態 Wave、plan.md 中介與回追；可能簡化成固定管線或併入 build（大，架構面） | E 之後 |
| 9 | mobile 何時加入、用什麼測試工具 | 要支援，還沒做 | E 之後 |
| 10 | skill 的 `allowed-tools` 隔離與模型分級 | 規劃：「另開一個 Claude 審查測試」改成 plugin subagent `agents/test-dsl-reviewer.md`，審查標準只寫一處、工具限唯讀；模型分級在 `/build` 執行期派 subagent 時決定 | E 之後 |
| 11 | constitution skill 的份量 | 只在 init 放 README，卻維護 SKILL、2 條 rule 與各 skill 的讀取步驟 | 要用時再長 |
| 12 | UI 品質的視覺閉環（Playwright 截圖＋多模態比對） | 現在讀 `ui/*.html` 與原始碼比對，web 跑 Playwright 功能測試 | UI 品質成痛點時 |
| 13 | 長期發布方式 | 只用 `claude --plugin-dir` 測試；正式要走本機 marketplace 還是 git 託管，未定 | MVP 完成後 |
| 14 | 部署 | 每個要上線的系統都要，要先由使用者決定。要一起定的：CI 與 Dockerfile；正式環境的 migration（現在只在開發環境套用，第一次上線時資料表不會建立）；Hono core 在正式環境怎麼跑（開發與測試期由 Node 直接執行 TS，骨架的 `start` 暫時也直接跑 TS）；在 proxy 後面怎麼拿到真實的 client IP 與追蹤編號（security.md §0），拿到之後限流改成依 IP 計算（現在整台共用一個額度，一個人灌流量就會擋住所有人）；web 伺服器先取資料時，core 看到的是 web 伺服器的 IP，改成依 IP 限流時 web 要把使用者的 IP 帶給 core；web 伺服器呼叫 core 的位址可能和瀏覽器不同（內網位址），現在兩邊共用 `NEXT_PUBLIC_API_BASE_URL`；TLS 與 HSTS；正式環境的映像要不要做漏洞掃描；資料庫備份；log 送到哪裡、出錯時誰會知道；core 前面若放連線池（例如 PgBouncer），Hono 以連線參數送出的 `statement_timeout` 預設會被拒絕連線，到時改由資料庫角色或連線池的設定處理。.NET 從機器的時區資料找業務時區，映像要帶時區資料（Alpine 與 chiseled 映像預設沒有）；缺了 core 會拒絕啟動並說明原因 | E 之後、第一次上線前 |
| 15 | 已建好的專案怎麼升級（stack 的版本、骨架、規範） | 不跟著 plugin 更新，更新技術的 skill 也不管；升級時照新版本查 Context7、改程式、跑 `just check` | 第一次真的要升級時 |
| 16 | dual-BFF | BFF 可選（`decisions.md`） | 依使用者指示 |

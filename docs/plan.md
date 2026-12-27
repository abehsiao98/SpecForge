# 計畫

現在在哪、接下來做什麼、還要使用者決定什麼。計畫只有這一份：要細部步驟時，開工才寫在該項底下，做完連同該項刪掉（結果在程式與 git）。定案在 `decisions.md`，發現的問題在 `feedback.md`。

## 現在在哪

模板（init、.NET 與 Hono 的 core、Next.js 的 web）能用，由 real-run 驗證；`stacks/` 的寫法之後會重新設計，在那之前不改它。

`/specify` 的 3 個 skill 和 `/build` 的 7 個都重寫好了。`/build` 能自動測的都過了（4 句話各跑 3 次），也在沙盒的複本裡自動跑完兩次：從審過的規格做到全綠，和從「成品哪裡不對」找出原因、補測試、修好。下面第 1、2 項會改到兩個指令的流程，做完才請使用者試跑（E）。

## 順序

1. 每個 skill 獨立，用產物交接（下一節）。
2. `tasks.md` 由 script 管（再下一節）。
3. 第一次整條試跑（E）。排在改 `stacks/` 之前，壞了才分得出是 skill 還是 stack 的問題。
4. `init` 和 `.claude/skills/upgrade-stacks/` 改成 `skill-form-sop/` 的寫法。`init` 的完成訊息順便建議用自動模式開 Claude Code。
5. 重新設計 `stacks/` 的寫法：怎麼寫還沒討論。做 `/build` 的例子時發現、到時一起看的：
   - `just test-<端>` 收不下 feature 名稱，只跑一個 feature 要照各 stack 規範的「聚焦執行」下指令。
   - web 的測試結束時拍照的程式、每個人各用一個瀏覽器的工具，每個專案都會寫一樣的，可以放進模板。
   - web 的測試：每秒請求的上限要調高（`feedback.md` 的 F5），也要跑快一點（F8）。
   - .NET 的長度檢查要和契約算法一樣（F9）。
6. 其餘的先後還沒定（「待決定」第 3 項）。目前排的是模板收尾（G）→ 更新技術（H）→ mobile。

括號裡的字母是使用者常用的代號；沒列出的字母是已經做完的工作。

## 每個 skill 獨立，用產物交接

走法在 `decisions.md` 的「/specify」和「skill」，檔案都改好了。還沒做的：`/specify` 的 8 句測試各跑 3 次都過，再用好幾句對話跑一次「問 1，其他這樣就好」，使用者同意全部最多 10 美元。過了就 push，commit 已經在本機。

對話壓縮後接不接得起來（`feedback.md` 的 F7）還沒驗，和下一節 `/build` 的測試一起做。

## `tasks.md` 由 script 管（F11）

使用者 2026-12-27 同意，由審查的 session 轉達。花費沒有另外同意，要花錢的測試先問。

- `tasks.md` 由 script 產生和修改，位置和格式固定。做完一件，script 打勾，再說下一件是什麼、叫哪個 skill。只管到一行，不管每一個標籤。
- 順序和要叫的 skill 都寫在 `skills/build/templates/tasks.md`，script 只照著念：要改流程，改範本就好。
- 要判斷的還是 AI：做好了沒、哪裡要重做、原因、哪些要告訴使用者。
- 「改了這個，後面哪些要跟著重做」放進 script，並從 `skills/build/rules/tasks.md` 刪掉，不兩邊寫。只做現在流程有的事，不檢查也不稽核 `tasks.md`。
- 建議的指令：`new` 照範本產生，`next` 印出第一件沒打勾的，`done` 打勾並印下一件，`redo` 改回沒打勾、寫上原因、把要跟著重做的也改回，再印下一件。原因的文字會有引號和反引號，直接放在指令的參數裡會被 shell 改掉。
- 打勾和重做的規則用免費的 `scripts/tasks.test.ts` 驗，一定要有這個順序：全部打勾 → 使用者說 `web/todos/todo-creation` 不對 → Gherkin 和 DSL → web 的測試 → 審 web 的測試，回報說例子要再改 → 回到 Gherkin 和 DSL → web 的測試 → 審 web 的測試 → `web/todos/todo-creation` → 全部檢查和 commit。
- `/build` 的 `normal` 要改 `tasks.md`，但 Windows 上的測試不能執行指令，要重新設計；要執行指令的部分留到試跑看。`change-of-mind` 已經改成要直接接到 `/specify`，還沒跑過，和 `normal` 一起問使用者花費。
- 一輪大約執行 30 次，沒開自動模式時可能每次都跳詢問。要不要在 `SKILL.md` 開頭加 `allowed-tools`、只放行這一支 script，問使用者。
- 一起做的：
  - `/build` Phase 1 的第 1 步只讀憲法和 `places.md`，`decide.md`、`ask.md`、`checks.md` 移到用到的 Phase 或 [IF]。
  - `skill-form-sop/rules/files.md` 寫明什麼時候寫 script：每次結果都一樣的寫成 script，格式固定、內容要想的用範本，要判斷的寫規定；試跑時 AI 自己臨時寫程式去做的事，代表那裡該有 script。

## 第一次整條試跑（E）

用 12-06 第 1 次試跑的同一份待辦清單跑完一輪：init → `/specify` → `/build` → 全綠，再用 `just dev` 實際操作成品。前半（init → `/specify`）跑完了，也合格；`C:\specforge-sandbox` 留著審過的規格和雛形，從那裡接著跑 `/build`。`/specify` 後來改過流程，最後再試一次。

- 使用者親自回答所有提問與審核。範圍是 .NET core＋web，資料存後端；那份需求寫了要存 LocalStorage，正好驗證 `/specify` 會先問。
- 記錄：每一步有沒有用、一輪從頭到全綠花多久、停下來問幾次與值不值得問、程式碼品質。
- 觀察：改需求的第二輪（步驟 7，從來沒有整個跑過）是不是只改受影響的地方，原本的測試有沒有維持全綠；實作途中有沒有繞過 `design-data` 直接改資料結構（DBML 與程式對不上）；受保護骨架、加套件與規格結構變更的確認會不會太常跳出來；自動模式的權限詢問會不會太多（自動試跑時，一般模式一小時跳 243 次，自動模式半小時 1 次）；「待決定」裡標「E 時觀察」的項目。
- 產物互相矛盾出現一次，就加一個檢查一致性的 skill（使用者選了先不加）。
- 跑完讀那次的 session 紀錄：AI 在哪一步重讀、猜測或走回頭路，讀了哪些沒用到的檔案。
- 發現的全部記進 `feedback.md`，由使用者決定哪些修回定案。

### 使用者照著做的步驟

1. 打開 Docker Desktop，等它顯示執行中。整輪大約 2 小時，大部分時間不用看著，但很吃額度，在 5 小時額度剛重置時開始；做到一半停掉的話，開新對話說「接著做」。
2. 開新的終端機，在 `C:\specforge-sandbox` 執行 `claude --plugin-dir C:\SpecForge --permission-mode auto --model sonnet`。
3. 說「規格我都看過了，可以開始做了。」，不提 `/build`，看它會不會自己啟用。帳號裝了 superpowers 就先停用，它會要求 AI 每次先用 skill，看不出是不是自己啟用。
4. 一定會停下來問：同不同意新增存待辦的資料表。自動試跑時還問了規格沒寫到的事（兩個人同時勾選同一筆怎麼辦），回答後請你再審一次改過的規格。裝網頁的套件時會跳出權限詢問。每一次停下來，都記下問了什麼、值不值得問。
5. 看到完成報告後，照它寫的打開成品，把「怎麼試」的每一條做一遍。
6. 哪裡不對就直接說，看它會不會自己找出原因並修好。
7. 說一個還沒想清楚的新功能，例如「我想讓待辦可以貼標籤，不要太多個」，不提 `/specify`。看它會不會自己啟用、列出的題目值不值得問、你說停之前有沒有替你決定。審完之後開新對話，用 `/build` 做到全綠。
8. 照 `skill-form-sop/rules/trial.md` 的每一條回報。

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
| 6 | 專案規範放哪裡 | 放 `.claude/constitution/`（誰讀見 `decisions.md`「規格」），用自然語言請 Claude 改。`init` 一定會放 `README.md`，所以沒有規範時也會讀：自動試跑的 42 個對話有 41 個讀了那份空的說明。條件改成「README 以外」的話，寫在 README 裡的規範會漏讀，先不改。可以改放 `.claude/rules/`：Claude Code 碰到對應的檔案就自動載入，skill 不用再有讀它的步驟，少一個概念 | 重新設計 stack 的寫法時 |
| 7 | 產品碼 refactor 要不要加獨立的 review subagent | 刻意不做；機器檢查先頂 | E 時觀察，品質不足再加 |
| 9 | mobile 何時加入、用什麼測試工具 | 要支援，還沒做 | E 之後 |
| 10 | skill 的 `allowed-tools` 隔離與模型分級 | `review-tests` 已經限唯讀（`agents/reader.md`）；其他 skill 用哪個模型，等 E 看到哪一步慢或貴再定 | E 之後 |
| 13 | 長期發布方式 | 只用 `claude --plugin-dir` 測試；正式要走本機 marketplace 還是 git 託管，未定 | MVP 完成後 |
| 14 | 部署 | 每個要上線的系統都要，要先由使用者決定。要一起定的：CI 與 Dockerfile；正式環境的 migration（現在只在開發環境套用，第一次上線時資料表不會建立）；Hono core 在正式環境怎麼跑（開發與測試期由 Node 直接執行 TS，骨架的 `start` 暫時也直接跑 TS）；在 proxy 後面怎麼拿到真實的 client IP 與追蹤編號（security.md §0），拿到之後限流改成依 IP 計算（現在整台共用一個額度，一個人灌流量就會擋住所有人）；web 伺服器先取資料時，core 看到的是 web 伺服器的 IP，改成依 IP 限流時 web 要把使用者的 IP 帶給 core；web 伺服器呼叫 core 的位址可能和瀏覽器不同（內網位址），現在兩邊共用 `NEXT_PUBLIC_API_BASE_URL`；TLS 與 HSTS；正式環境的映像要不要做漏洞掃描；資料庫備份；log 送到哪裡、出錯時誰會知道；core 前面若放連線池（例如 PgBouncer），Hono 以連線參數送出的 `statement_timeout` 預設會被拒絕連線，到時改由資料庫角色或連線池的設定處理。.NET 從機器的時區資料找業務時區，映像要帶時區資料（Alpine 與 chiseled 映像預設沒有）；缺了 core 會拒絕啟動並說明原因 | E 之後、第一次上線前 |
| 15 | 已建好的專案怎麼升級（stack 的版本、骨架、規範），或拿到 `stacks/` 後來新增的技術 | 不跟著 plugin 更新，`upgrade-stacks` 也不管；升級時照新版本查 Context7、改程式、跑 `just check`。`/specify` 遇到缺技術會停下來，加進 `stacks/` 之後，現有的專案還是拿不到 | 第一次真的要升級，或第一次缺技術時 |
| 16 | dual-BFF | BFF 可選（`decisions.md`） | 依使用者指示 |

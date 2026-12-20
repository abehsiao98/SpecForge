# 減重與真實性改造（2026-12-12 定案）

來源：三份外部 review，逐條核對並由 subagent 實驗驗證。使用者決定：**1B**（修衝突並砍流程）、直接在 `main` 上做、init **一開始就檢查環境**。註解採 B：只在「不寫會被改壞」的地方留一行原因。

原則：

- 用最少內容把 AI 導到對的路。硬性約束只放在產品上（lint、架構測試、真實環境測試、Tier 1 smoke），不放在流程文件上；不加文件格式稽核。
- 固定、可重現的工作交給 script，需要判斷的才交給 AI。
- lint 或骨架已經擋下的規則，stack 規範不再寫成長文。
- 模板已做的事，規範只寫一行「已做 X（在哪個受保護的檔案），功能裡不要再做」，不描述模板內部怎麼做；規範只寫 AI 寫功能時要照做或要避開的事（使用者 2026-12-19）。
- 可以調整的參數不寫死，各只有一個地方管：API 的限制寫在契約（例如每頁上限在共用參數 `Limit`），程式照契約讀；執行環境的設定走環境變數，有預設值、不合法就拒絕啟動（使用者 2026-12-19）。
- 模板用高槓桿的現代寫法：優先用平台原生的新機制（例如 pnpm catalog、`devEngines`），不自造機制（使用者 2026-12-12）。

執行順序：A → F → D 的清理（多餘註解、過期文件；使用者 2026-12-12 要求提前）→ B → **精簡 G → C → E → H**（2026-12-17 使用者決定，取代 G → C → D 其餘 → E → H；G 砍到精實核心見 2026-12-17 進度，規範瘦身即原 D 其餘併進 G，E 提前到 C 之後）。A 先做，因為之後每批都用它建全新專案來驗證；F 緊接在 A 之後，因為它要搬動 A 剛做好的模板與 init。G 排在 C 之前（使用者 2026-12-14 決定）：先把固定基線與插槽收進模板，C 改 skill 時正好納入模板帶來的測試句子。H 排在 E 之後：它用 G ⓪ 的 real-run 驗證，第一次用是 E 之後評估 TypeScript 7 與 .NET 11（見 E）；但 H 的連帶修改＝版本治理落實，與 G 無依賴，已核准先做（見 2026-12-17 進度「線一」）。每批合併前派 subagent 審查該批改動。

## 進度（2026-12-15）

- 2026-12-13 使用者對照意圖（當時 `重構計畫.md` §1.1 的 12-13 版）檢查後定案：新增 F，並補進 B、C、E（見各節）。
- 2026-12-14 使用者給了新的意圖原文（`重構計畫.md` §1.1），對照後定案：新增 G（模板的企業基線），排在 C 之前；C 補上規格結構變更的確認與 skill 的新寫法；登入要不要放進模板待決定（`重構計畫.md` §10）。
- 2026-12-15 使用者決定：init 一開始就擋缺少的工具，包括各 stack 自己的（例如 .NET SDK），不等選了 core 才擋（`重構計畫.md` §8）。已改。
- 2026-12-15 G 動工前審查計畫（外部審查＋核對），使用者決定：畫面上的時間依業務時區顯示，不依瀏覽器的時區；審查與核對的修正全部寫進 G（見各段）；表不再分種類（取代 12-14 的寫法）；部署從「不放進模板」改列 `重構計畫.md` §10。
- 2026-12-15 第二輪審查 G（對照「每個系統都會用到」），使用者決定：兩人同時編輯同一筆資料時預設擋下（取代 12-14 把樂觀鎖列在「不放進模板」）；其餘修正寫進 G（見各段）；`重構計畫.md` §5 補上「既有的表新增必填欄位」，§10 的部署多記三件。
- 2026-12-15 第三輪審查 G（對照目標，看各段接起來會不會出 bug），使用者決定照建議全部寫入（見各段）：給使用者看的錯誤文字就是 core 的 `detail`；新增與更新成功回整筆；時間的輸入也依業務時區，契約的時間只收 UTC；Windows 上 .NET 換不了測試的時區，改成擋讀本機時區的寫法；`just check` 加 web 的正式建置；log 不含資料值；只有查詢重試；④ 的探測改成 real-run 的固定項目；業務時區改成專案常數；`重構計畫.md` §10 的部署多記兩件。
- 2026-12-15 使用者決定：更新技術改成使用者要更新時才跑的維護 skill，只更新 SpecForge 的 stack 模組（套件、版本、模板程式），也找更好的替代技術；已建好的專案不管。stack 模組改寫精確版號，init 照抄、不再上網查版本，也不再列出新版本：只有跑這個 skill 時版本才會變（取代 2026-12-12 的「建專案時才查最新版」；見 H，`重構計畫.md` §7）。
- 2026-12-17 使用者對一份 G／C／E／H review 的方向定案（對照「每個系統都會用到的該有、越高槓桿越簡單越好、每件事都必要」）：**G 砍到精實核心並提前 E**，執行順序改成 **精簡 G → C → E → H**（E 依賴 C，排在 C 之後；原 D 其餘的規範瘦身併進 G 邊做邊砍）。
  - G 只留每個系統都會用到且實作很輕的部分，技術上改採平台原生／高槓桿做法，三個翻案：(1) .NET 改用 Microsoft.CodeAnalysis.BannedApiAnalyzers（`BannedSymbols.txt`）宣告禁用 API（`TimeZoneInfo.Local`、`DateTime.Now`、裸 `Results.*`、直呼 `ExecuteUpdate` 等），取代架構測試裡的自寫正則掃描；「用註解關 lint」（`#pragma`、`SuppressMessage`）那塊 BannedApiAnalyzers 蓋不到，SuppressionTests 的這個角色保留（落實時確認能搬多少）。(2) G ③ 的 `version` 與樂觀鎖只給契約有 PUT 的表（由 API 是否更新決定，不另標種類），唯讀／查找／只增的表不背 `version`，省掉 `ExecuteUpdate` 補 `version` 那套；`created_at`／`updated_at` 仍每張表都有。(3) G ④ 契約回歸 OpenAPI 自然語意：body 不再「一律必填＋沒值給 null」，改回自然的 `required` 清單（連帶 §5 判斷契約結構變更改回看 `required`、G ④ real-run 探測與 G ⑤ 表單的「選填送 null」一起改）。
  - 原提的第 4 項「web 拿掉 SSR prefetch-by-default」**收回**：使用者要 SEO，保留 G ⑤ 伺服器先取資料、頁面帶內容送出（G ⑤ 取資料那段不變），SEO 從 `重構計畫.md` §2 反目標移出，各頁 title／描述／sitemap 由 /build 按功能補。
  - 規範瘦身（原 D 其餘，併進 G）：`typescript.md` 砍掉 lint 已擋的段（type vs interface、禁 enum、const/let、箭頭函式、命名），留 §7 分層 Result、§8 副作用、§14 Node 直跑雷；`csharp.md` 砍 sealed／現代語法／命名／SOLID 表（analyzer 已擋），留 §9 例外階層、§10 EF Core 筆記。
  - 登入：core 現在就預留 JWT Bearer（只驗章、不自發 token，測試用對稱 dev key 簽假 token），web 維持瀏覽器直連 core，解掉 `重構計畫.md` §10 登入待決、解鎖 G ⑤，合 §7（外部 IdP、core 只驗章）。
  - **線一｜版本治理落實（`重構計畫.md` §7／H 已核准，與 G 無依賴，先做）**：init 拿掉 `pinVersions` 連網改寫、改純照抄精確版號；模板由浮動範圍（`^5.0.0`／`10.*`／`postgres:17`）改寫精確版號；check-registry 從「不准殘留範圍」改成「只准精確版號」；查詢搬進 upgrade-stacks skill，走平台原生 `pnpm outdated`／`dotnet list package --outdated`（刪掉自寫的 `npm.ts`／`nuget.ts` 查詢；Docker 映像主版號沒有原生 outdated，`docker.ts` 留一小段）。Docker 死機期間只能跑靜態檢查（`node --test`、check-skills、check-registry）驗證，real-run 待有 Docker 的機器。**（線一已實作 2026-12-17：模板全部寫精確版號；check-registry 只准精確版號；`init.ts` 去掉 `pinVersions`／`outdated`，改純複製＋無網路 `unpinned` 防呆；`PackageSource` 瘦成 `{holds, ranges}`，`npm.ts`／`nuget.ts` 刪掉 rewrite/releases，`docker.ts` 留 `hubTags`；新增 `.claude/skills/upgrade-stacks/` 維護者 skill 與 `scripts/upgrade-inventory.ts`（對 init 建好的專案跑 native outdated＋hubTags、彙整並標主版號）；init SKILL.md／`adding-a-stack.md`／CLAUDE.md 已同步。靜態全綠：check-registry OK、check-skills 0、`node --test` 50/50。已 commit `de05388` 並 push。2026-12-17 Docker 恢復後實機複驗通過：.NET＋web、Hono＋web 全新專案 init 全綠、`just check` 綠、git 乾淨，init 不再列出新版本。）**
- 2026-12-17 精簡 G 的 Docker-free groundwork（Docker 死機期間先做；骨架程式與 real-run 待有 Docker 的機器）：
  - **設計慣例已落地（commit `0d3ae76`，未 push）**：G①–⑤ 的固定慣例（命名、id／時間／日期、列舉／數字、每表 `created_at`／`updated_at`＋PUT 表 `version`、關聯與索引、分頁、長度階梯、body 自然語意、拒絕狀態碼、業務時區、介面語言）寫進 `stacks/frame/techstack.template.md`；`skills/data-plan/templates/data-model.example.dbml` 照慣例改寫（`timestamptz` 存 UTC、文字列舉、每表時間欄位、PUT 表 `version`、長度階梯、外鍵與篩選排序欄位加索引）；`init.test` 加斷言鎖住組裝後的 techstack.md 含這些慣例。靜態全綠（check-registry OK、check-skills 0、`node --test` 50/50）。
  - **規範瘦身延後到 Docker 階段（使用者 2026-12-17 決定）**：核對現有 lint/analyzer 後，§26 的 cut-target 多半不是硬擋——TS 只有 type-vs-interface（`consistent-type-definitions:error`）、禁 enum（`no-restricted-syntax`＋base tsconfig `erasableSyntaxOnly`）、箭頭函式（`func-style:error`）硬擋；C# 只有 file-scoped namespace、pattern-matching-over-cast（`:error`）、private field `_camelCase`（`error`）硬擋。其餘（const/let 的「let 限迴圈、禁 var」、完整命名表、`is`／`has` 布林前綴、sealed 對 public class、現代語法多為 `:suggestion`、SOLID）是 suggestion／warn／沒規則。安全做完整 trim 要先補強 enforcement（`:suggestion`→`error`、補 var-ban／命名→error／sealed 等），而改 lint 設定得對組好的專案跑 `just check` 才驗得到（Docker）；故規範瘦身與 enforcement 補強一起留到 Docker 階段（prose 兼「第一次就寫對」的指引，落實時評估砍後是否增加 lint 來回）。
  - **G 要新增的套件（清單已記，實際加入與拍板留到 Docker 階段）**：.NET 的 `EFCore.NamingConventions`（snake_case，G③）、`Microsoft.Extensions.TimeProvider.Testing`（測試控時，G②）、`Microsoft.CodeAnalysis.BannedApiAnalyzers`（§24 翻案一，`BannedSymbols.txt` 宣告禁用 API；SuppressionTests 保留 `#pragma`／`SuppressMessage` 角色）；web 的 `@tanstack/react-form`（TanStack Form，G⑤，直接吃 Zod schema，欄位路徑和 `errors` key 一致）。`@tanstack/react-query` 已在 catalog、改成一開始就裝。使用者 2026-12-17 決定：清單先留在文件當計畫，實際要哪些（含 web 表單用 TanStack Form 或 React Hook Form）與精確版號，都在 Docker 階段寫骨架、能 real-run 驗證時一起定——那時才看得出各套件真正要不要。§G 細節（§208／211／227 仍寫「架構測試／測試」）在落實 BannedApiAnalyzers 時一併對齊。
- 2026-12-17 Docker 恢復，精簡 G 開工：路線與各段細部見 `docs/2026-12-17-slim-g-plan.md`。使用者同意照路線的順序做：⓪ → 規範瘦身＋lint 補強 → ① → ② → ③ → ④ → 登入預留 → ⑤；要新增套件的段落，到時再問。
  - **⓪ 完成**：`scripts/real-run.ts` 為每個 core 各建一個全新專案，放在 `%TEMP%\sfr\` 下、用很短的名稱（專案內最深的檔案已 212 字元，Windows 上限 260）。流程是：跑 init（含全部檢查）→ 跑專案裡的 `just check` → 確認 git 乾淨 → 用 init 自己的 `assemble` 比對第一個 commit。init 在檢查之後才 commit，所以內容固定的產物 git 看起來照樣乾淨，只有這個比對抓得到：多了檔案（lockfile 除外）代表檢查產物沒進 `.gitignore`，少了代表模板檔被誤擋。最後不論成敗都 `docker compose down`。CLAUDE.md 的驗證、upgrade-stacks 的盤點、adding-a-stack 的驗證都改用它。subagent 審查後的修正：輸出照寫出的順序合流、拋例外也照樣收 Docker、文件照實寫。
  - 比對第一次跑就抓到一個問題：`next dev` 會在 `apps/web/` 寫一份 Next 自己的 `AGENTS.md`，要 AI 讀 Next 附的文件、照 Next 的升級提醒去做，而 init 一直把它 commit 進每個新專案。這和版本治理衝突（版本只在使用者決定時改），所以 web 的 `next.config.ts` 改成 `agentRules: false`、`experimental.agentUpgrade: false`。實機：兩個 core 全綠。
  - 第 1 段動工前的實測，修正上面「規範瘦身延後」那條的核對：
    - .NET：`選項 = 值:error` 在命令列 build 有效（IDE0161、IDE0020 都擋下）。但命名規則裡寫的 `severity = error` 在 build 時不算數，私有欄位的 `_camelCase` 其實沒擋，要另寫 `dotnet_diagnostic.IDE1006.severity = error`；照現在的規則直接開，`private static readonly` 與 `const` 也會被要求加底線。CA1852 只管 internal 型別，public class 沒寫 `sealed` 擋不到。
    - TS：`var` 沒擋（`suspicious/noVar` 不在 Biome 的建議規則裡，要明寫）；命名規則只是 warn，lint 照樣 exit 0；檔名與 `.then()` 也沒擋。
  - **第 1 段（規範瘦身＋lint 補強）完成**，細部與探測結果見 `56407e4` 版計畫的段 1：
    - .NET：命名（`IDE1006` 開成 error，補齊介面、型別參數、const、`private static readonly` 等規則）、switch expression、pattern matching、primary constructor、collection expression（型別寬鬆相符也算）、expression body（屬性與 lambda 寫得成 `=>` 就要寫，方法限一行）都改成 build 錯誤；collection expression 的選項名稱原本寫錯、從沒生效，一併改正。新增架構測試：Api 裡不是 abstract 的 class 都要 `sealed`（`Program`、NSwag 與 migration 產生的除外）。`SuppressionTests` 加擋 `[GeneratedCode]`：放在手寫的 class 上，分析器就整個跳過它。骨架被抓到 4 個 lambda、1 個方法，已改。
    - TS（hono 與 web）：Biome 加 `noVar`、命名改 error、檔名要 kebab-case。物件的鍵與型別屬性改成四種常見格式都可以（`{ Pending: … } as const`、header、外部 API 的 snake_case 才寫得出來，又不能用註解關）。shadcn 的 6 個元件照樣綠，不用另外放行。
    - 規範：`typescript.md`、`csharp.md` 開頭各一段「已擋」清單，刪掉被擋的長文、SOLID 表與 TS 速查表，章節改用標題引用。順手刪掉三條不成立的例外：`declare global` 裡可用 `interface`、function overload 要用 `function`（兩條 lint 照樣擋、又不能用註解關）、step definitions 不必 `sealed`（骨架的 step 本來就 sealed）。SOLID 表裡的「不寫 `NotImplementedException`」沒有別處擋，暫時留一行，第 ② 段用 BannedApiAnalyzers 禁掉後再刪。
    - 擋不住、留在規範裡的：布林前綴、`.then()`、named export、`let` 只限迴圈、LINQ query syntax、一檔一型別等。
    - subagent 審查「修完就能 commit」，修正都探測過（細節見 `56407e4` 版計畫的 Task 1.4）。實機：兩個 core 全綠。
  - **第 2 段（① 錯誤、追蹤與維運）完成**，細部與探測結果見 `56407e4` 版計畫的段 2：
    - ProblemDetails 固定六個欄位；`detail` 是給使用者看的 zh-TW 文字，基礎設施的錯誤用兩個 core 一字不差的固定文字。`traceId`＝`X-Request-Id`＝log 的編號，由 core 產生：.NET 換掉 hosting 讀 trace context 的 propagator，請求帶來的 `traceparent` 不被採用（拿掉那行，基線就紅）。
    - 每個請求一行 JSON log，資料庫錯誤只記代碼與約束名稱。.NET 用內建的 JSON console formatter，欄位名照平台；EF Core 記失敗 SQL 的類別在受保護的 `appsettings.json` 關掉（`ConfigureWarnings` 被 SuppressionTests 擋）。
    - `/health/ready` 檢查資料庫、結果重用 1 秒，連不上回 503；兩個健康檢查都寫進契約、不限流、不記 log。每個請求 30 秒逾時回 504；Hono 的連線池加逾時與 `DATABASE_POOL_MAX`，.NET 的寫在規範（連線字串）。回應預設 `no-store`。
    - 唯一鍵與外鍵衝突（.NET 加並行衝突）由基礎設施回 409；唯一索引可以對應請求欄位（.NET `ReportsConflictOn`、Hono `reportConflictsOn`），`errors` 標出那個欄位。兩個 core 各一個自己建表的基線測試。
    - `just audit`：registry 加 `audit`（frame 的 `pnpm audit`、.NET 的 `dotnet package list --vulnerable --include-transitive`），每行失敗都不擋下一行、也不算失敗。`minimumReleaseAge: 1440`、`trustPolicy: no-downgrade`；兩個 csproj 讓 NU1900–NU1905 維持警告。
    - 全新專案的 `just audit` 列出 pnpm 的 7 個已知漏洞（1 critical、5 high、1 moderate），全在 `@hey-api/openapi-ts` 帶進來的 `cross-spawn`、`js-yaml`、`semver`；Hono 專案另有 drizzle-kit 帶進來的 `esbuild`（moderate）。都是開發時的工具；要不要升版由使用者用 `/upgrade-stacks` 決定。NuGet 沒有。
    - 規範照實寫：`security.md` §6 不再分環境、改成 `detail` 的兩種來源；§3 加 `no-store`；兩個 core 的規範補上模板已做的事與唯一索引的寫法；`csharp.md` 刪掉舊的例外處理器全文。
    - subagent 審查「修完才能 commit」，修正都先寫會紅的測試或探測（細節見 `56407e4` 版計畫的 Task 2.6）：Hono 連不上資料庫這類錯誤的 log 帶著 Drizzle 列出的參數值，改成只記查詢本身與底層錯誤；.NET `ExecuteUpdate`／`ExecuteDelete` 的衝突回 500，改成 409。資安基線因此多三句：未知路由的固定文字、資料庫連不上時 readiness 回 503、刪除還被引用的資料回 409。
    - 確認審查（只看上面的修正）「修完就能 commit」，五個小地方：.NET 的衝突處理改從索引的 metadata 拿 model（slice 自己建的 context 在例外到 handler 前已 dispose，原本變 500；基線的測試 endpoint 改成自己建、自己 dispose context，守住這個情況）；Hono 的 `causeOf` 遇到 `cause` 串成環時停下（原本在 `onError` 裡卡死整個程序）；兩處規範文字與一處註解。Hono 以連線參數送 `statement_timeout`，core 前面放 PgBouncer 時預設會被拒絕連線，記進 `重構計畫.md` §10 的部署。
  - 2026-12-18 使用者決定：
    - 第 3～7 段要新增的套件照計畫一次確認、全部加入：.NET 的 `Microsoft.Extensions.TimeProvider.Testing`、`Microsoft.CodeAnalysis.BannedApiAnalyzers`（第 3 段）、`EFCore.NamingConventions`（第 4 段）、`Microsoft.AspNetCore.Authentication.JwtBearer`（第 6 段），web 表單用 TanStack Form（`@tanstack/react-form`，第 7 段）。實作時發現用不到的就不加，並回報。
    - 每段 commit 後直接 push 到 `origin/main`，不再每次另問。
  - **第 3 段（② 設定與時間）完成**，細部與探測結果見 `56407e4` 版計畫的段 3：
    - 設定：.NET 改用 Options（`AppSettings`：DataAnnotations＋`ValidateOnStart`），設定都在 `Build()` 之後才讀，測試改得到；`Security:BodyLimit:MaxSize` 改名 `BODY_LIMIT_BYTES`。web 的設定集中在 `lib/config.ts`（Zod），`instrumentation.ts` 讓 `next dev` 一啟動就驗；不從 `next.config.ts` 載入，因為 `next typegen` 也載入它，卻不讀 `.env.development`。只有設定模組讀環境變數：Hono 與 web 用 lint，.NET 用 `BannedSymbols.txt` 加一條架構測試（Features、Domain 不依賴 `IConfiguration`）。
    - 時鐘：.NET 注入 `TimeProvider`（Program.cs 註冊自己的 `SystemClock`，`TimeProvider.System` 也禁掉），Hono 用 `deps.clock`；讀系統時間由 `BannedSymbols.txt`（.NET）與 lint（Hono 的 features、domain）擋。「今天」：`time.GetBusinessToday()`、`clock.today()`。
    - 業務時區是 init 的專案常數 `{{BUSINESS_TIME_ZONE}}`（`Asia/Taipei`），寫進兩個 core、web 與 `techstack.md`。.NET 找不到這個時區就拒絕啟動（容器映像可能沒有時區資料，記進 `重構計畫.md` §10）。
    - 讀本機時區：.NET 在 Windows 換不了測試的時區，由 `BannedSymbols.txt` 擋（共 23 條，含把沒帶時區的 `DateTime` 轉成 `DateTimeOffset`；BannedApiAnalyzers 連隱含轉換都認得）。Hono 的測試與 web 的 Playwright 用 `TZ=UTC`：開發機在台北時，用錯時區的 `today()` 只在 `TZ=UTC` 下會紅（突變實測）。
    - 測試：「現在時間是 "yyyy-MM-dd HH:mm"」（業務時區），沒設的 scenario 停在 2000-01-01T00:00Z；core 的基線多一個 `clock.feature`（當地 00:30 與 23:30，「今天」都是那一天）。`NotImplementedException` 也由 `BannedSymbols.txt` 擋。
    - subagent 審查「修完就能 commit」：測試時鐘帶著 +08:00，用 UTC 日期算「今天」的錯寫法照綠，改成先轉 UTC；「現在時間是」改成不分關鍵字；幾處規範與註解照實寫。NSwag 的 `dateType` 帶到第 5 段。
  - **第 4 段（③ 資料存取）完成**，細部與探測結果見 `56407e4` 版計畫的段 4：
    - 命名：.NET 用 `EFCore.NamingConventions`（`UseSnakeCaseNamingConvention()`），Hono 的 drizzle 設 `casing: 'snake_case'`。.NET 的 `AppDbContext` 不放 `DbSet`、列入受保護；`AppFactory` 不再自己註冊 DbContext，命名與時間的設定只在 Program.cs 一處。
    - 型別與刪除：列舉存文字（.NET 全域轉換，Hono 由 lint 擋 `pgEnum`）；.NET 拿掉 `CascadeDeleteConvention`，外鍵預設不連帶刪除，和 Hono 一樣。
    - 時間與版本由基礎設施填，資料庫不設預設值：.NET 是 `SaveChanges` 的攔截器（`RowStamps`）讀注入的 `TimeProvider`；Hono 是 `rows.ts` 的 `...timestamps`／`...versioned`，由 Drizzle 從 app 的時鐘填，表裡自己寫這三個欄位由 lint 擋。PUT 帶版本：.NET `ExpectVersion`、Hono `updateVersioned`，版本對不上回 409；只改到子列時一樣對父層呼叫，父層的版本照樣檢查、加一。一次更新多筆：.NET 用模板的 `ExecuteStampedUpdateAsync`（`ExecuteUpdate` 由 `BannedSymbols.txt` 禁），Hono 的 `db.update` 本來就會填。
    - raw SQL 與交易：.NET 由 `BannedSymbols.txt` 禁 raw SQL 的七個多載（插值字串的寫法照樣能用）；Hono 由 lint 擋交易的 callback 裡用 `db` 與 SQL 裡的交易指令。
    - 基線多兩個：`data-conventions.feature` 查套完 migration 的測試資料庫（每張表的時間欄位、不帶時區的時間、`version`、外鍵的索引）；`row-stamps.feature` 用測試自己建的表，驗新增、更新、帶舊版本與一次更新多筆時的時間與版本。骨架沒有業務表，資料庫的檢查靠探測確認會紅。
    - 破壞性 migration：registry 的 `migration` 寫明產生指令、哪些是 migration 檔、哪些寫法危險；`just migration` 產生後列出，`just migration-report <起點>` 列出起點之後的 migration，改到或刪掉已有的也列為危險；只列出、不會失敗。migration 資料夾受保護。
    - 規範：兩個 core 加上 ORM 筆記與上面的寫法；`csharp.md` 不再建議 `FindAsync`（預設 NoTracking 下讀到的不追蹤，改了不會存）；DBML 範例照 ③ 的慣例改。
    - subagent 審查：第一次在額度用完時中斷，從它的紀錄取出已探測的問題，修正都先確認會紅。Hono 的 `updateVersioned` 只認名叫 `id` 的主鍵；lint 誤擋 `save({ db: tx })`，也沒擋表裡手寫、讀系統時鐘的時間欄位；.NET 的 `db.Update(new …)` 把 `created_at` 寫成 0001-01-01；只改到子列時父層的版本不動，第二個用戶會蓋掉第一個的修改；專案放在另一個 git repo 裡時，報告漏列改過的 migration；Hono 一次新增讀兩次時鐘。
    - 第二次審查「修完就能 commit」，修正都先確認會紅：.NET 的 probe 改走 `AppDbContext` 自己的 model（原本 `AppDbContext` 拿掉慣例照綠）；有 `Version` 的資料不經 `ExpectVersion` 就存檔改成丟錯（原本漏呼叫或直接設版本時，版本檢查悄悄失效）；Hono 的 `updateVersioned` 不寫 body 裡的主鍵與時間；schema 檔的 lint 擋換名的時間欄位與讀時鐘；資料慣例的檢查涵蓋 public 以外的 schema；報告在還沒有 commit 的 repo 裡也能用。使用者決定（2026-12-19）既有的表加唯一鍵或外鍵也列為危險，同一個 migration 建的表不列。
  - 2026-12-19 清理（使用者要求刪掉不需要的文件與註解）：第 1～4 段加的模板註解照 §D 的規則再清一次：說明寫法、規範已寫或測試已守住的刪掉，其餘縮成一行拿掉就會被改壞的原因；justfile 兩個 migration 指令的說明跟上唯一鍵與外鍵。計畫刪掉已完成各段的細部，只留帶到第 5 段的事與接受不修。
  - **第 5 段（④ 契約慣例＋real-run 的固定探測）完成**，細部與探測結果見計畫的段 5。開工與併進來的修正都由另一個 session 轉達使用者的選擇：
    - 契約：`redocly.yaml` 十五條規則（長度、pattern、數字範圍、uuid、`additionalProperties: false`、狀態碼清單、不准 PATCH）＋分頁格式的外掛（`tools/contract-rules.ts`）。NSwag 與 hey-api 都改讀 `redocly bundle` 打包的單一檔：NSwag 讀不了 api-plan 的拆檔，hey-api 的型別名稱會帶檔名。
    - 固定探測：`scripts/probe/` 一份契約、輸入與預期，兩個 core 各在 `stacks/core/<id>/probe/` 放實作；real-run 加上它、跑完 `just check` 再起 core 送輸入。修之前 Hono 紅 17 項（全在回應）、.NET 紅 64 項，修完全綠。
    - .NET：`Infrastructure/Http/` 讓 body 與 path／query 都照契約讀（列舉只收契約的字串、時間只收 `Z`、缺欄位標出路徑），回應的選填沒值不送；`Results`、`[AsParameters]` 與解析時間字串的 API 進 `BannedSymbols.txt`；`EndpointContractTests` 查收送的型別；分頁用 `Paging`。
    - Hono：回應一律 `respond`／`noContent`（過契約的 schema），`validate` 轉 path／query 的型別，PUT 的 body 用 `replacement`，分頁用 `readPage`；lint 擋 features 直接送回應、引用 `zod`、PUT 沒用 `replacement`。
    - 兩個 core 的 CORS 拿掉 PATCH。規範照新原則改寫：「模板已做」每項一行。G0–G4 審查的修正一起做：`csharp.md` 的資料表時間、Hono 測試另建 app 的時鐘、real-run 每個 core 只留最新的專案。
    - subagent 審查 10 項，使用者選 A：.NET 的架構測試改看 handler 的回傳型別；陣列的 null 元素回 400；請求 body 的陣列元素只能是物件、列舉或 uuid／日期／時間字串（契約規則：.NET 產生的型別掛不了元素的長度與 pattern）；GET 回陣列要分頁；`nswag.json`、`openapi-ts.config.ts` 受保護；規範跟上。資料庫的列舉另外做。
    - 可以調整的參數不寫死（使用者 2026-12-19）：每頁的預設與上限只在契約的共用參數 `Limit`、`Offset`；.NET 讀打包進程式的契約，照它驗 path／query 並補預設值。逾時走環境變數（`REQUEST_TIMEOUT_SECONDS`，Hono 另有資料庫的兩個），上限一天。
    - 確認審查「可以 commit」。另提的項目中，csharp.md 的範例先修；其餘七項（架構測試比對每個 endpoint 自己的型別、請求裡的物件要列欄位、route constraint、時間字串的禁用、`style`／`explode`、探測讀契約的分頁值、會關掉檢查的指令先問）照計畫的 Task 5.8 另一個 commit 修。
    - Task 5.8 完成（2026-12-20）：架構測試照契約比對每個 endpoint 的 body、成功回應與參數（JSON body 一律引用 `components/schemas` 裡有名字的 schema，由契約規則擋），不收 `HttpContext`、`HttpRequest`，route 不加 constraint；請求裡的物件都列出欄位、參數不寫 `style`／`explode`（契約規則）；解析時間字串的禁用補齊；探測從專案的契約讀每頁的預設與上限；Redocly 與 ESLint 會寫忽略檔的指令先問使用者。每項都先確認會紅，real-run 兩個 core 全綠。驗證時另外發現兩件（`content` 寫的參數、沒寫 `type` 的 schema 與可為 null 的引用），待使用者決定，見計畫的 Task 5.8。
    - 共用層與語言（2026-12-20 使用者決定，計畫的 Task 5.9，排在第 6 段之前）：`stacks/frame/` 改成依領域分資料夾的共用層 `stacks/shared/`，語言的寫法規範與檢查設定（Biome、ESLint、tsconfig、`packages/shared`、C# 的 `.editorconfig`）放 `shared/languages/<語言>/`，stack 只放自己特有的做法；npm 版本由用到它的領域寫。分工原則記在 `重構計畫.md` §7。完成（2026-12-20）：建出來的專案檔案位置不變，只有 Biome 與 `.editorconfig` 拆成根目錄的語言規則加 stack 自己的設定；靜態與 real-run 全綠，Biome 與 C# 的命名規則照樣擋。
- A：完成（2026-12-13）。兩輪審查的問題都已修：
  - .NET 測試摘要固定用英文（`DOTNET_CLI_UI_LANGUAGE=en`，寫在 stack 的 `env`）；.NET 檢查拆成架構測試與 scenario 兩項，各自至少 1 個。
  - `git init` 移到所有檢查之後，第一個 commit 失敗時顯示 ⚠ 與修法。
  - 沒有變數、不含版本的檔案原樣複製。
  - NuGet 查版本改用 `dotnet package search`，查版本在專案目錄裡執行。
  - 鎖版之後再用較寬鬆的解析查一次，還有範圍就失敗（含 `.props`／`.targets`、named catalog、行內 catalog、`<Version>` 子元素）。
  - frame 加 `failIfNoMatch: true`（pnpm 12.10 起）。
  - 專案代號不可是各端套件名或 stack 宣告的保留名稱（.NET 的 `program`）。
  - 槽位目錄已存在就停，衝突檢查在工具檢查之前；載入 `stack.ts` 時檢查欄位；計數在 NaN 時也算失敗；check-registry 的 catalog 名稱不論是否為範圍都收。
  - 文件：README 前置需求、Biome `$schema`、init SKILL.md 轉述 ⚠。
  - 實機：用最終版建全新專案，Hono＋web 與 .NET＋web 全綠，`just test-all` 綠。
  - 留到 F：csproj（改 CPM 後）改寫結果的測試、三個 Reqnroll 套件要同版的註明、`adding-a-stack.md` 補 `allowBuilds` 與 NuGet 範圍寫法。
- F：完成（2026-12-13）。
  - `stacks/` 是 registry：`frame/`（`frame.ts`、`npm.ts`、骨架、共通規範、techstack 模板）與 `core/dotnet`、`core/hono`、`web/nextjs`（`stack.ts`、骨架、規範；.NET 另有 `nuget.ts`）。init 只剩通用流程。
  - 規範複製進專案 `.claude/rules/`：frame 的自帶 `paths:`，stack 的由 init 依 slot 加上，專案名稱一併代入。受保護路徑寫進 `.claude/settings.json` 的 `ask`。
  - lint 不能用註解關規則：ESLint `noInlineConfig`、`ban-ts-comment`、擋 `biome-ignore`；.NET 用 `SuppressionTests` 掃原始碼。Hono 的命名例外改寫在 `biome.json`。
  - 資安基線的 feature 只在 frame 的 `specs/baseline/` 放一份，三個 runner 都指向它。
  - 版本：npm 全進 catalog（`catalogMode: strict`），.NET 改用 CPM；web 之後才裝的套件事先列入、一起鎖定；init 列出範圍外的新版本（ℹ），維護者可用 `init.ts outdated` 查（線一後已取消，改走 `/upgrade-stacks`——見上 2026-12-17「線一」）。
  - 差異表已刪；用戶端看得到的保證寫進契約 `errors` 的說明與 STANDARDS 的 Then 原則。
  - 審查的 8 項（沒有程式錯誤）已處理：.NET 的 handler 改由各 slice 在 `IEndpointModule.AddServices` 註冊，`Program.cs` 不必再改；SuppressionTests 也擋 `# pragma`、任何 `SuppressMessage`、`<auto-generated>` 與偽裝成產生檔的檔名；能關掉 lint 或 analyzer 的設定檔不論深度都受保護，.NET 的 `appsettings*.json` 也是；不複製的建置輸出改由各 stack 宣告（`ignore`），`.gitignore` 拆到各 slot；hook 分得出「沒有 recipe」與「契約有錯」；STANDARDS 補回兩條寫 scenario 的規則。兩項留給 B（見 B）。
  - 重跑實機時另外修了兩項：Reqnroll 的 code-behind 改產生在 `obj/`（連結進來的 `specs/` feature 只有這樣才受支援，`specs/` 也不再多出 `.feature.cs`）；NuGet 範圍都限制在一個主版號內（原本多數寫 `*`，新的主版號會直接進到新專案，而不是列成提案）。
  - 第二輪審查（確認修正）再修：SuppressionTests 也檢查 slot 往上到專案根目錄有沒有 `Directory.Build.*`、`*.rsp`、`.globalconfig`（MSBuild 與編譯器會往上找）；Biome 的 `.biome.json` 也受保護；用 `pnpm add` 加 catalog 已列的套件不算繞過確認（之後改成加套件一律跳確認，見 D 的清理）；`SuppressMessage` 只比對屬性寫法；STANDARDS 那句拆成錯誤回應與 `Content-Type` 兩條。
  - 提前做完：B 的 Redocly 鎖版（`just lint-contracts`，hook 也改呼叫它）；D 的 `onError` 標頭說明搬進 `hono-api.md`。
  - 留給 B：.NET `ScenarioHooks.cs` 改成動態清表後列入受保護路徑；測試用的 Postgres 映像標籤（`postgres:17`）沒有鎖版，B 加 `compose.yaml` 時讓開發與測試共用同一個版本來源。留給 C：`skills/tasks/templates/tasks.example.md` 的 TS 範例隨 tasks.md 改寫。
  - 實機：Hono＋web、.NET＋web 全新專案全綠，`just check` 綠；hook、`outdated`、用註解關規則會被擋，都實測過。測試目錄放在 %TEMP% 時，Windows 的自動清理（SilentCleanup）會刪掉 node_modules 裡的空檔案（pnpm 硬連結讓它們看起來很舊），跑檢查前要重新 `pnpm install --force`。
- D 的清理：完成（2026-12-13）。
  - 模板註解只留「不寫會被改壞」的一行原因；B 會改寫的檔案留給 B（`Program.cs`、測試 hooks、限流、web 的 fetch 與 Playwright 設定）。`typescript.md` 補兩條原則（`csharp.md` 已有）。CLAUDE.md 已縮。
  - 已刪：`docs/plans/`（含舊的第 2 次試跑 runbook，寫的是 C 之前的流程；E 的 runbook 另寫，見 `重構計畫.md` §10）、四份 brick 設計（registry、contracts、Hono core、Tier 1）、`skill-slim-design.md`。母設計 `2026-12-08-multi-stack-design.md` 保留，〈下一步〉改成現況。
  - 審查補回被刪文件裡還沒記到別處的兩項：.NET 不設 `applicationUrl`（寫進 `dotnet-api.md`）；justfile 的 `lint`、`build` 不含 .NET core（記進 B）。母設計註明與之後的文件衝突時以後者為準。
  - 審查發現 F 的一個誤解：`catalogMode: strict` 只擋已列套件的其他版本，沒列的套件 `pnpm add` 會直接加進 catalog；Bash 指令也不受 `Edit(...)` 的確認管。規範與 `重構計畫.md` 已改正。使用者決定加套件、升套件的指令也跳確認：frame 與各 stack 在 `packageCommands` 宣告，init 寫成 Bash 與 PowerShell 兩種 `ask` 規則；任何深度的 `package.json` 也改由 frame 保護。
- B 分四段做，每段實機綠了再往下：① .NET 結構 ② 開發環境與 migration ③ web 接真後端、呼叫後端只有一條路 ④ 兩個 core 共通的項目（限流、413、契約自動重產等）。
- B ①（.NET 結構）：完成（2026-12-13）。
  - `services/core` 拆成 `Api/`（`Api.csproj`）與 `Tests/`（`Tests.csproj`，引用 Api），由 `Core.slnx` 串起來，`dotnet test services/core` 照樣跑全部。拆開後拿掉的繞道：`GenerateProgramFile`、`public partial class Program`（.NET 10 自動產生）、AppFactory 指定 content root、「正式程式不引用測試」的架構測試（編譯器已擋）。測試專案用 `AnalysisLevel 10.0-default`；CA1062 只管 Api，測試裡的 `ThrowIfNull` 拿掉。
  - InvariantGlobalization 不加回（技術決定）：測試要載入 zh-TW feature 的文化資料，正式程式與測試的文化設定不同，會出現測試綠、上線壞。
  - 拆開後發現：NSwag 產的 DTO 一直用 Newtonsoft 的屬性（靠測試套件間接帶進 Newtonsoft 才編得過），ASP.NET Core 的 System.Text.Json 不看這些屬性。改成 `jsonLibrary: SystemTextJson`。
  - 工具鏈鎖版：stack 可帶 `root/`，init 放到專案根目錄，check-registry 檢查不和 frame 或其他端撞名；.NET 的 `global.json`（10.0.100、`latestFeature`、不用預覽版）放這裡並受保護（`protected` 以 `/` 開頭的從專案根目錄算）。`AnalysisLevel` 固定 `10.0-recommended`，拿掉 `LangVersion latest`。
  - NSwag：`Inputs` 涵蓋整個 `specs/truth/contracts/`；新 clone 第一次 build 就把產生的 DTO 編進去。
  - 審查補強：SuppressionTests 也抓專案子資料夾裡的 `.globalconfig` 與 `.editorconfig`（Roslyn 會讀原始碼旁邊的），不再略過 `.feature.cs`（code-behind 已在 obj/）；受保護清單加上 .NET 10 也會讀的 `Api.settings*.json`；init 組裝時同一路徑（不分大小寫）有兩個來源就失敗，check-registry 對每種 stack 組合跑一次；frame 的受保護 glob 不可以 `/` 開頭。B ② 加 migration 時，SuppressionTests 要放行 EF 產生的檔案。
  - 實機：.NET＋web 全新專案全綠（架構測試 5、scenario 6、web 1），`just check` 綠，SDK 由 `global.json` 選到 10.0.x；新 clone 第一次 build 就能引用產生的型別（拿掉修正則 CS0246），只改 `components/` 也會重產 DTO。
- B ②（開發環境與 migration）：完成（2026-12-13）。
  - frame 的 `compose.yaml` 提供開發用的 `db`（資料存在 volume）。映像寫主版號（`postgres:17`），新的版本來源 `stacks/frame/docker.ts` 在 init 時換成 Docker Hub 上該主版號最新的標籤，有新主版號就列進 ℹ 報告；frame 的 `packages` 改成清單。core 的測試讀這裡的映像，測試與 `just dev` 跑同一版 PostgreSQL。
  - justfile：`just dev` 先起資料庫，再以 `[parallel]` 同時跑各端的 `dev`（just 最低版本改成 1.42）；另有 `just db`；`just migration <名稱>` 跑 stack 的 `migration`。`lint`、`build`、`build-all`、`dev <套件>` 刪除（`just check` 已涵蓋 lint）。
  - Hono：migration 放 `drizzle/`（骨架帶空的 journal）。drizzle 的 `migrate()` 不檢查漏產的 migration，測試的 `BeforeAll` 先用 drizzle-kit 的 API 比對 schema 與最後一個 snapshot（和 `just migration` 同一套比對），有變更就失敗，再套用 migration；`server.ts` 在 development 套用。
  - .NET：EF Core migration 放 `Api/Infrastructure/Data/Migrations/`，`dotnet-ef` 的版本在 `.config/dotnet-tools.json`（nuget.ts 一併鎖版；install 跑 `dotnet tool restore`；`dotnet tool install／update` 也跳確認）。`Program.cs` 在 Development 套用（測試主機也是 Development），模型改了沒產 migration 時 EF Core 拒絕套用。清表改成動態（保留 migration 歷史表）。EF 的 migration 範本違反風格規則與 CA1062，資料夾在 `.editorconfig` 標成產生的程式；SuppressionTests 只在這個資料夾放行 EF 的標記，並檢查裡面只有 EF 寫的檔案。
  - 實機發現：Design 帶給 Api 最新的 `EntityFrameworkCore.Relational`，測試專案卻拿到 Npgsql 要求的舊版（MSB3277）；Api 改成直接引用 Relational。
  - 審查補強：
    - .NET 的 scenario 改成一次跑一個：xUnit 預設讓不同 feature 同時跑，而每個 scenario 都清空所有表。
    - Hono 的檢查改成比對 snapshot：drizzle-kit 的 diff 遇到可能的改名會停下來問，沒有終端機就失敗。檢查讀 `drizzle.config.ts` 的 casing，這個檔也改成受保護。規範補上：沒有終端機時 drizzle-kit 不寫改名的 migration（結束碼仍是 0），要分兩次做或請使用者在終端機執行。
    - 開發資料庫只開給本機（每個專案的密碼都一樣）。
    - SuppressionTests 也擋 EF Core 的 `ConfigureWarnings`，因為它關得掉漏產 migration 的檢查。
    - .NET 的 migration 名稱用 PascalCase（EF 拿它當類別名稱）。core 的 stack 必須宣告帶 `{{name}}` 的 `migration`。
    - 版本來源的寬鬆讀法（compose 映像、工具清單）改得比改寫寬，才接得住漏網的範圍。`just dev` 的說明註明新的 migration 要重開才套用。
  - `db-test`（web 測試用）延到 B ③，那時才有人用。
  - 實機：.NET＋web 與 Hono＋web 全新專案全綠，`just check` 綠。加一張表、跑 `just migration` 後 `just check` 綠。`just dev` 下 core `/health` 與 web 都回 200，開發資料庫有新表、migration 已套用（只開給本機的 port 也連得上），停掉後兩個都關。改模型不產 migration，core 測試紅（.NET 是 EF Core 的 PendingModelChangesWarning）；Hono 的欄位改名也是紅，沒有停下來問。
- B ③（web 接真後端、呼叫後端只有一條路）：完成（2026-12-13）。
  - `compose.yaml` 加 `db-test`（和 `db` 共用一段設定；port 5433，資料放 tmpfs）。core 的 stack 宣告 `testServer`，init 寫成 `just core-for-tests`：core 聽 5100、連 `db-test`（每次重建）、允許 `http://localhost:3100` 呼叫，啟動時套用 migration。`pg` 移到 frame 的 catalog（web 的測試也用）。
  - web 測試：Playwright 起 `just core-for-tests` 與 port 3100 的 `next dev`，不攔截請求；每個 scenario 前清空所有表（名稱以 `__` 開頭的 migration 歷史除外），只用一個 worker；跑完由 `e2e/teardown.ts` 移除 `db-test`（每個專案都用 port 5433）。core 的 stdout 不顯示（.NET 的 EF Core 在新資料庫上第一次 migrate 會記一筆預期中的查詢失敗，混進測試輸出會誤導；建置錯誤在先跑的 core 測試就看得到）。step 直接用契約的 client，`e2e/fixtures.ts` 已把它指向測試 core。
  - Next 16 不讓同一個輸出目錄跑兩個 dev server：測試的輸出目錄改成 `.next/e2e`，`just dev` 開著也能跑。`next-env.d.ts` 不進版控，`typecheck` 先跑 `next typegen`。
  - 呼叫後端只經 `lib/api.ts`：契約套件也匯出 client（hey-api 的 `includeInEntry`），`lib/api.ts` 用 `NEXT_PUBLIC_API_BASE_URL` 設定位址、拒絕送往其他主機的呼叫，再匯出全部；`serverFetch`／`clientFetch` 與 `server-only` 刪除。ESLint 擋 `fetch`（含 `window`、`globalThis`、`self`、`global` 上的）、`XMLHttpRequest`、`EventSource`、`navigator.sendBeacon`、Node 的 http 模組，以及在 `lib/api.ts` 與測試以外引用契約套件的值（型別可以）。頁面只認 `.tsx`／`.ts`（`pageExtensions`）。G-1 改寫；`.env.development` 提供開發用的位址。
  - 契約加 `/health`（`getHealth`）。web 的 `/backend-status` 從瀏覽器呼叫它，smoke 多一條 scenario 驗整條路；這頁受保護。`/health` 不會回 4xx，Redocly 的 `operation-4xx-response` 用 `.redocly.lint-ignore.yaml` 放行這一處（受保護）。
  - 實機發現：.NET 的 `just dev` 執行中鎖住 `bin/` 的檔案，同時跑 `just check` 會建置失敗（MSB3027）。`dev` 改用自己的建置輸出（`--artifacts-path Api/bin/watch`）；`adding-a-stack.md` 補上「`dev` 不和檢查共用建置輸出」。
  - 審查補強：測試資料庫用完移除；`lib/api.ts` 在執行時擋其他主機（原本只靠 lint，呼叫時自帶 `baseUrl` 擋不到）；多擋幾種自己發請求的方式與 `.js` 頁面（見上）；smoke 的定位限在 `main` 裡（Next 的 dev 指示器也是 `role=status`）；單元測試確認測試資料庫、core 與 web 的位址一致，清表只碰得到測試資料庫；Hono 的連線池加 error listener，資料庫重啟（或測試移除資料庫）時 process 不會當掉。
  - 不處理：用動態 `import()` 引用契約套件，lint 擋不到，但這樣拿到的 client 沒有位址，呼叫不會成功；`next build` 會清掉 `.next/e2e`，只在測試進行中同時 build 才有影響。
  - 留給 B ④：web 測試和 core 共用限流額度（現在每分鐘 100 次，改成每秒 100 次後才不會撞到）；新 clone 要先 `just generate`（`lib/api.ts` 在執行時引用契約套件），由 `postinstall` 解決。
  - 實機：.NET＋web 與 Hono＋web 全新專案全綠、`just check` 綠，跑完不留 `db-test`。lint 擋下 `fetch`、`window.fetch`、`global.fetch`、`XMLHttpRequest`、`navigator.sendBeacon`、`node:http` 與在 `components/` 引用契約套件的值，型別與測試的引用照過；`lib/api.ts` 擋下自帶 `baseUrl` 與改 `setConfig` 的呼叫。加一張表、跑 `just migration` 後，web scenario 證明每個 scenario 前已清空、migration 歷史還在。`just dev` 開著時 `just check` 綠（.NET 改用自己的建置輸出之後）；`.jsx` 頁面是 404；開發中的 `/backend-status` 在瀏覽器顯示 ok。最終版（不顯示 core 的 stdout）再建兩個全新專案，`just check` 綠。
- B ④（兩個 core 共通的項目）：完成（2026-12-14）。
  - 限流：兩個 core 都是整個實例每秒 100 次的洪水保護（`RATE_LIMIT_PER_SECOND`，不是正整數就拒絕啟動），`/health` 不計；web 測試不再和 core 搶每分鐘 100 次的額度。.NET 的 `CORS_ORIGIN` 是空字串也拒絕啟動，和 Hono 一致。
  - 413：資安基線加「宣告的 body 超過 1 MiB 回 413」，兩個 core 一起驗。Kestrel 只在讀 body 時才擋，測試主機完全不擋：.NET 的 `Program.cs` 在 endpoint 執行前檢查宣告的長度（並帶 `Connection: close`），沒宣告長度的 body 仍由 Kestrel 在讀取時擋下。413 的 `title` 用 RFC 9110 的 `Content Too Large`。
  - 契約自動重產：hook 改名 `hooks/contracts.ts`，契約 lint 通過後跑 `just generate`；根目錄的 `postinstall` 也跑，新 clone 只要 `pnpm install`。`just check` 先跑 `just lint-contracts` 再跑 `just generate`。init 的安裝只剩 `pnpm install`。
  - shadcn：規範寫成實測過的步驟：先裝 Tailwind，`shadcn init --defaults --base radix --no-monorepo` 不會停下來問，之後 `shadcn add`，再用 Biome 排版。骨架補上 `@/*` 別名與 Biome 讀 Tailwind 的 CSS；`components/ui/**` 與 `hooks/**`（shadcn 產生的 hook）不套 `func-style` 與 `consistent-type-definitions`。shadcn 4 用 `cn` 套件取代 `clsx`、`tailwind-merge`，catalog 跟著改。
  - 文件：`重構計畫.md` 補上 B 的定案（呼叫後端只有一條路、開發環境與 migration、web 測試打真的 core、shadcn 的例外、hook 重產）；`adding-a-stack.md` 補「契約一改就重產」。
  - 審查補強：shadcn 的 hook 也放行（見上）。基線原本寫成任何超過 1 MiB 的 body 都在路由前擋下，其實兩個 core 都只對宣告的長度這樣做（沒宣告的在 endpoint 讀取時擋，沒有資安缺口），文字改成「宣告的」，行為不變。`just check` 原本可能拿舊的契約產物通過，改成先重產（見上）。
  - 實機發現：全新 web 專案的 lint 有兩個警告（`playwright.config.ts` 的環境變數名稱），web 的 Biome 和 Hono 一樣改成允許物件屬性用 CONSTANT_CASE。shadcn 的 sidebar 直接寫 `document.cookie`，會留一個 Biome 警告，不影響檢查。
  - 實機：Hono＋web 與 .NET＋web 全新專案全綠、`just check` 綠。新 clone 只跑 `pnpm install` 就有契約產物，web typecheck 綠。hook：改了契約，產物馬上更新；契約壞了回 exit 2 並附 Redocly 的錯誤。`just dev` 的真實伺服器上：宣告 1 MiB＋1 byte 回 413 ProblemDetails（`Content Too Large`），剛好 1 MiB 照常進路由；同時送 150 個請求，100 個通過、50 個 429（帶 `Retry-After`），`/health` 的 150 個全是 200，一秒後恢復。設定不合法時在啟動時拒絕並說明原因：Hono 試了 `CORS_ORIGIN` 空字串與 `RATE_LIMIT_PER_SECOND=0`，.NET 試了空字串、`*`、`0`、`abc`。照規範加入 shadcn 的 button、card、input、dialog、dropdown-menu、sidebar 後，web 的 lint 與 typecheck 綠，catalog 沒多出沒列過的套件。不經過 hook 手改契約的欄位名稱後，`just check` 先重產，在還讀舊欄位的頁面轉紅。

## A. init 改成 script

（這節是 A 當時的計畫。之後改掉的：stack 目錄搬到 plugin 根目錄的 `stacks/`，型別在 `stacks/registry.ts`；check-registry 不再逐字比對 smoke feature；NuGet 的範圍改寫在 Central Package Management 的 `Directory.Packages.props`（以上見 F）；`DotnetApi.sln` 改成 `Core.slnx`（B ①）；init 第一步缺任何工具就停，包括各 stack 自己的，選 core 時不再標本機能不能用（2026-12-15 使用者決定，`重構計畫.md` §8）；stack 改寫精確版號，init 照抄、不再查最新版（2026-12-15 使用者決定，見 H）。）

- `skills/init/scripts/init.ts`：
  - `probe`：一次檢查所有 stack 需要的工具（node、pnpm、docker、git、just，以及各 core 自己的，例如 .NET SDK 10），回報每個 stack 能不能用、缺什麼、怎麼裝。.NET 要有主版號 10 的 SDK：只裝 SDK 11 跑不了 net10.0 的測試。
  - `names`：由專案名稱衍生英文代號、C# namespace、開發資料庫名稱；衍生不出英文代號時由使用者另給。
  - `create`：複製骨架、代入專案名稱、把版本範圍換成精確版號，組出 justfile、`techstack.md`、`PREREQUISITES.md`，安裝後跑各 stack 的檢查（0 個 scenario 算失敗），最後 `git init` 並建第一個 commit（目錄原本就是 git repo 時不 commit；/build 要用 git diff 算規格改了什麼）。不覆寫任何既有檔案。
- init 的 SKILL.md 只剩五步：
  1. 跑 probe，缺共用工具就停，並給安裝方式。
  2. 讓使用者選 core：每個選項標「本機可用」或缺什麼，不標推薦；選了缺工具的就停，並給安裝方式。
  3. 問專案名稱，把衍生值與各端 stack 一次列給使用者確認。
  4. 跑 create。
  5. 回報。
- 每個 stack 自帶資料，目錄即 registry（OCP，使用者 2026-12-12 選 A）：`templates/stacks/<端>/<id>/` 放 `skeleton/` 與 `stack.ts`（slot、所需工具、測試、安裝與檢查指令、techstack 內容）。加 stack、加套件、升版都只動該 stack 的目錄，init 不用改。`skills/init/scripts/stacks.ts` 只剩型別與載入。
  - 刪除 `profile.md`：init 不再解析 Markdown；裡面的說明 tech-spec 都已有（唯一缺的 `DotnetApi.sln` 不可刪的原因補進 `dotnet-api.md`）。
  - `check-registry.ts` 只留 script 管不到的檢查：每個 stack 目錄有 `stack.ts` 與 `skeleton/`；同一端各 stack 的 smoke feature 逐字相同（含同一 stack 內不得有同名 feature）；catalog 已列的套件一律寫 `"catalog:"`。
  - `stack-onboard` 改成維護者文件 `docs/adding-a-stack.md`。
- 套件與版本由各 stack 自己決定（OCP，使用者 2026-12-12 選 A），仍是建專案時才查最新版：
  - 模板用各生態系的原生寫法寫範圍：package.json 寫 semver（`^5.0.0`），csproj 寫 NuGet 浮動版本（`10.*`）。各端共用的工具鏈集中在 frame `pnpm-workspace.yaml` 的 `catalog`，package.json 寫 `"catalog:"`。
  - init 建專案時把每個範圍換成範圍內最新的穩定版，寫成精確版號（依版號大小比較；registry 是照發布時間排列的）。peer 範圍、`workspace:`、`catalog:` 不動。
  - 之後的 `pnpm add` 由 `savePrefix: ""` 自動寫精確版號。
  - 刪除所有 `PLACEHOLDERS.md` 與 `{{X_VERSION}}` 變數，不另設版本規則檔。專案名稱類變數見 `init.ts`。`PREREQUISITES.md` 改由 init 依所選 stack 產生。
- pnpm：根目錄 `package.json` 以 `devEngines.packageManager` 宣告 `^12.10.0`（12.10 起才讀 `pnpm-workspace.yaml` 的 `failIfNoMatch`：`--filter` 對不到套件就失敗）。pnpm 會自動切到符合的版本，並把實際版本記進 lockfile。本機 pnpm 下限 11.0，因為從這版起才支援這個欄位的版本範圍。just 改成必要工具（使用者 2026-12-12 確認），因為 `just dev` 是使用者驗收成品的入口。

## F. stack 模組化（2026-12-13 使用者決定，見 `重構計畫.md` §3.4、§6、§7）

目標：加一個 stack，只要在 `stacks/` 加一個目錄；skills、init、hooks 都不用改。

- **目錄**：plugin 根目錄 `stacks/`，`frame/` 加上 `core/dotnet/`、`core/hono/`、`web/nextjs/`，各自放 `stack.ts`、`skeleton/` 與規範。`skills/init/templates/` 與 `tech-specs/` 併進來；共通規範（security、typescript）依適用範圍歸 frame 或各 stack。（2026-12-20 起 `frame/` 改成依領域分資料夾的共用層 `shared/`，見 G 的進度。）
- **skill 不碰技術**：清掉 skill 裡的技術名稱（讀規範順序、implement 規則的例子、implement 完成條件裡的 `npx @redocly/cli`、STANDARDS.md 與範例的 Playwright、init 的 C# namespace），刪除 `_shared/tech-reference-reading-order.md`。skill 只用端、`specs/truth/`、`techstack.md` 與 `just` 指令。
- **規範依路徑載入**：init 把所選 stack 的規範複製進專案 `.claude/rules/`，每份標上 `paths:`（例：`services/core/**`）。
- **init 只剩通用流程**：npm 與 NuGet 的版號查詢、改寫搬進 stack 模組（npm 由 frame 提供，NuGet 由 .NET 提供）；只屬於某個 stack 的 `allowBuilds` 搬進該 stack。
- **資安基線一份**：core 的 smoke／資安基線 Gherkin 只在 frame 放一份，各 core 的 runner 指向它；`check-registry` 的逐字比對拿掉。
- **兩個 core 的差異表**：刪除前逐項確認有沒有用戶端依賴，有的寫進契約或資安基線，沒有的直接刪。
- **受保護骨架**：`stack.ts` 列出受保護路徑，init 寫進專案 `.claude/settings.json` 的 `ask` 權限規則；lint 關掉用註解停用規則的功能。
- **`just check`**：init 依各 stack 的檢查清單產生，一次跑完 lint、型別檢查、架構測試與 BDD 測試。
- **版本清單**：npm 全部進 pnpm catalog（strict 模式），.NET 改用 Central Package Management；`/build` 途中才會裝的套件由 stack 模組事先列出、一起鎖定；`techstack.md` 不寫版號。init 建專案時列出有新主版號、stack 還沒跟上的套件，另加一個不建專案也能查的維護者指令。（2026-12-15 改成：stack 寫精確版號、init 照抄，新版本只由 H 的 skill 查。）
- **Context7 查專案的版本**：在 `_shared` 寫一次，刪掉 5 份 tech-spec 裡「以最新文件為準」的句子。
- **`adding-a-stack.md`** 改寫成合格清單：對齊契約、通過 frame 的資安基線、通過自己的 lint／型別檢查／架構測試，並列出受保護路徑與規範；補 `allowBuilds` 與 NuGet 範圍寫法。
- A 移過來的小項：csproj（之後是 CPM）改寫結果的測試、三個 Reqnroll 套件要同版的註明。

## B. 產品本身的真實性

- **.NET 拆成 API 與測試兩個專案**（`重構計畫.md` §7，2026-12-09 決定、一直沒做；B 本來就要改 .NET 的測試，一起做）。
- **開發環境**：`compose.yaml` 提供 `db`（開發用、保留資料）與 `db-test`（web 測試用、tmpfs）。`just dev` 一鍵依序起 DB、core、web；core 在開發環境啟動時自動套用 migration。
- **migration**：
  - 兩個 core 都改用 migration（EF Core migrations／drizzle-kit generate），產生 migration 統一用 `just migration <name>`。
  - core 測試改成套用 migration，不再用 `EnsureCreated`／`drizzle-kit push`：改了資料模型卻沒產 migration，測試就紅。
- **web 測試接真後端**：
  - Playwright 起 core（指向 `db-test`）和 web；每個 scenario 前清空所有表，只用單一 worker。
  - 刪除 `page.route` 攔截請求的暗示。
  - web smoke 加一條真的打到 core 的 scenario，證明整條呼叫鏈是通的。
- **web 呼叫後端只有一條路**：
  - 只用 `@<proj>/contracts` 生成的 client，由 `lib/api.ts` 從環境變數設定 baseUrl；刪除 `serverFetch`／`clientFetch`。
  - ESLint 擋原生 `fetch`，也擋在 `lib/api.ts` 以外直接引用 client 的程式碼。
  - 改寫 security.md G-1；`apps/web/.env.development` 提供開發用的 API 位址。
- **契約改了自動重新產生**：
  - TS 端：PostToolUse hook 在 lint 通過後跑 contracts 的 generate；根目錄 `postinstall` 也跑一次，新 clone 不用額外步驟就能用。
  - .NET 端：NSwag 的 Inputs 改成整個 contracts 目錄，並修正新 clone 第一次 build 抓不到 `Generated/Contracts.g.cs` 的問題。
  - ~~Redocly 改成專案內 pin 版的 devDependency~~（F 已做：catalog 鎖版，`just lint-contracts`）。
- **.NET 測試改成動態清表**：比照 Hono，但排除 migration 歷史表。
- **限流預設**：兩個 core 都改成「整個實例每秒 100 次」的洪水保護，可用環境變數調整；同時修正 Program.cs 裡錯誤的說明。
- **shadcn 元件不套 house style**：Tailwind 與 shadcn 照原決定由 /build 按功能安裝。骨架先讓 `components/ui/**`（shadcn 產生的元件）不套 house style 的兩條規則，並實測加入 shadcn 元件後 lint 與型別檢查仍會過。
- **小修**：.NET 的 `CORS_ORIGIN` 為空字串時拒絕啟動，與 Hono 一致。
- **justfile 的其他 recipe**（D 審查）：`lint`、`build`、`build-all` 只跑 pnpm 套件，選 .NET 時不含 core。和 `just dev` 一起改成由 stack 提供，或刪掉（`just check` 已涵蓋 lint）。
- **.NET 工具鏈鎖版**（F 審查）：建專案時寫 `global.json`（`rollForward: latestFeature`），`AnalysisLevel` 固定在主版號（例如 `10.0-recommended`），拿掉 `LangVersion latest`；否則裝了較新 SDK 的機器會啟用新的 analyzer 規則，`just check` 無故變紅。`global.json` 要放在 dotnet 指令的工作目錄，和「拆成兩個專案」一起決定指令從哪裡執行。
- **body 上限的 baseline scenario**（F 審查）：baseline 加「超過上限回 413」，兩個 core 一起驗。.NET 的上限設在 Kestrel，測試用的 TestServer 不經過 Kestrel，要先找到測得到的做法。

## G. 模板的企業基線（2026-12-14 使用者決定，2026-12-15 審查後修正）

目標：每個系統都會用到的固定做法直接寫進 stack 模板，用測試或 lint 把關；AI 只填會隨業務變動的部分（`重構計畫.md` §3.6）。

- **做法**：分段做，每段用 `scripts/real-run.ts` 建兩個 core＋web 的全新專案，跑到全綠再派 subagent 審查。要新增的套件，動手前先列給使用者確認。規則搬進模板後，同時從 stack 規範刪掉。
- **插槽**：意圖說的「明確邊界標記的擴充插槽」用結構做到，不靠註解（使用者選的「結構化插槽」）：endpoint 與服務註冊放在各 slice 的資料夾、自動掛上；資料表的對應見 ③（.NET 每張表一個設定類別、自動登記；Hono 每張表一個 schema 檔，`schema/index.ts` 加一行匯出）；組裝檔受保護。背景事件處理器先不放（使用者決定），第一個需要的功能出現時由 /build 提出選項。
- **設計階段要知道的慣例**（分頁格式與預設筆數；字串的長度上限與不收空字串、空白；數字的上下限；id、時間、日期、列舉的寫法；body 欄位的寫法；更新方式、版本與成功時回整筆；刪除被引用的資料預設擋下；拒絕用哪些狀態碼，給使用者看的錯誤文字寫在 `detail`；不可重複靠唯一索引；列表的篩選與排序欄位要有索引；業務時區，畫面上的時間與輸入都依它；介面語言）寫進 frame 的 `techstack.md` 模板，和 PostgreSQL、UUID v7 放在一起（`重構計畫.md` §4.1）；各項內容見 ①～⑤。data-plan 每次寫 DBML 都會讀的範例（`skills/data-plan/templates/data-model.example.dbml`）在 ③④ 一起改成照這些慣例寫：它現在的列舉用 DBML 的 `Enum`、時間欄位不帶時區、多數表沒有 `created_at`／`updated_at`（之後還要加 `version`）、長度不在階梯上。
- **已經有的，不重做**：所有錯誤都是同一種 ProblemDetails；Hono 啟動時用 Zod 驗證設定；.NET 查詢預設不追蹤、沒開延遲載入；測試資料庫隔離（真的 PostgreSQL、套用 migration、每個 scenario 前 `TRUNCATE … RESTART IDENTITY CASCADE`。在之前清，前一個失敗時資料還留著方便查）。
- **新增的套件**（動手前再確認）：.NET 的 EFCore.NamingConventions（snake_case）、Microsoft.Extensions.TimeProvider.Testing（測試控制時間）與 Microsoft.CodeAnalysis.BannedApiAnalyzers（§24 翻案一，`BannedSymbols.txt` 宣告禁用 API，取代自寫正則掃描）；web 的表單套件（G ⑤）。TanStack Query 已在 catalog，改成一開始就裝。
- **.NET 擋用法的機制**（2026-12-17，§24 翻案一；調和下面各段）：下面寫「.NET 用架構測試／由測試擋 <某 API>」的（讀本機時區＋`DateTime.Now`／`Today`〔②〕、裸 `Results.*`〔④〕、直呼 `ExecuteUpdate`〔③〕、raw SQL〔③〕、Features 讀 `Environment`／`IConfiguration`〔②〕等），機制改用 `Microsoft.CodeAnalysis.BannedApiAnalyzers`（`BannedSymbols.txt`）宣告禁用 API、取代自寫正則掃描；`#pragma`／`SuppressMessage` 蓋不到的那塊由 `SuppressionTests` 保留。哪些搬得過去、哪些仍是讀中繼資料的架構測試（例如 ④ 檢查 request／response 用契約型別、沒宣告回應型別也算失敗），落實時確認（④：`Results`、`[AsParameters]` 進 `BannedSymbols.txt`，契約型別的檢查是架構測試 `EndpointContractTests`）。BannedApiAnalyzers 管整個專案、不能限定命名空間，所以「只有某些資料夾不能用」的規則留在架構測試（② 的 `IConfiguration`）。
- **不放進模板**（要用時由 /build 提出選項）：背景工作、OpenTelemetry 匯出、冪等鍵、API 版本、功能旗標、多租戶、操作紀錄、多語系、軟刪除、金額、cursor 分頁的程式。每個系統都要、但要先由使用者決定的，先不放：登入（`重構計畫.md` §10，G ⑤ 之前決定）與部署（CI、Dockerfile、正式環境怎麼跑等，`重構計畫.md` §10）。

### G ⓪ 一鍵實機

- `scripts/real-run.ts`（維護者用，不進產品專案）一次跑兩個 core：在短路徑建全新專案、跑 `just check`、確認 git 狀態乾淨、收掉 Docker，最後印出摘要。CLAUDE.md 的「驗證」改指向它。④ 的輸入探測做成固定項目（2026-12-15 使用者決定）：real-run 在全新專案加一份測試用的契約與 endpoint，每次都跑。這些正是升級 stack 時最容易悄悄改變的行為（例如 .NET 的列舉轉換器收不收數字），空模板的 `just check` 碰不到。其餘各段特有的探測（例如 413、限流）仍是一次性的。

### G ① 錯誤、追蹤與維運

- **ProblemDetails 固定六個欄位**：`type`、`title`、`status`、`detail`、`traceId`、`errors`，契約與兩個 core 一致。
- **給使用者看的錯誤文字就是 `detail`**：用介面語言寫，web 照原樣顯示，不自己編錯誤文字（斷線時沒有回應，用固定文字）。業務上的拒絕（例如「庫存不足」）由 AI 依驗收寫；基礎設施回的錯誤（409、413、429、逾時、5xx 等）用模板寫好的固定文字。web 因此不必分辨 409 是哪一種：同一個 PUT 可能因版本對不上回 409，也可能因業務狀態（例如「已出貨不能修改」）回 409，照原樣顯示 `detail` 就不會講錯話。業務規則寫進 `errors` 的欄位訊息（例如跨欄位的檢查）也用介面語言。
- **追蹤編號只由 core 產生**：回應的 `X-Request-Id`、ProblemDetails 的 `traceId` 與 log 是同一個值，格式用 W3C trace id（32 個十六進位字元；.NET 本來就產生這種編號，之後接 OpenTelemetry 也不用換）。瀏覽器不送，CORS 不變。ASP.NET Core 預設會沿用請求帶來的 `traceparent`，client 能自己指定編號，部署前先關掉。部署在會自己產生編號的 proxy 後面時要不要沿用它，和「取得真實 client IP」（security.md §0）一起在部署時決定（`重構計畫.md` §10）。
- **每個請求一行 JSON log**：方法、路由樣板（例如 `GET /todos/{id}`）、狀態碼、耗時、追蹤編號；不記 query string（裡面可能有個資）、body 與登入資訊。未預期的錯誤也記成 JSON，帶追蹤編號與例外細節（Hono 現在只有 `console.error`），錯誤畫面上的編號才查得到原因。log 不含資料值：資料庫錯誤只記錯誤代碼與約束名稱，不記錯誤訊息裡的 SQL 參數與資料庫附的細節（Hono 用的 Drizzle 0.45 把參數寫在查詢失敗的訊息裡，PostgreSQL 唯一鍵錯誤的細節也帶著值，例如 `Key (email)=(…)`；.NET 的 Npgsql 與 EF Core 預設已遮掉）。健康檢查不記，免得定時探測把 log 洗掉。Hono 用內建的 console，不加套件。
- **健康檢查分兩種**：`/health` 只看程式活著，`/health/ready` 檢查資料庫。兩個都寫進契約，回應用契約的型別（現在的 `/health` 回的是臨時拼出來的物件）。兩個都不算進限流，`/health/ready` 的資料庫檢查結果重用 1 秒，一直打它也打不到資料庫。不算進限流的原因：額度被灌滿時它也會回 429，負載平衡器會以為這台沒準備好而移出服務，部分請求被擋就變成整個服務停擺。
- **逾時與連線池**：每個請求都有逾時上限，逾時的回應也是 ProblemDetails（security.md §6 的框架錯誤清單補上這一項）。Hono 的連線池加連線與查詢逾時，連線數上限可用環境變數調；.NET 的連線池設定寫在連線字串。請求與 Hono 資料庫的逾時也走環境變數，有預設值（2026-12-19：可以調整的參數不寫死）。
- **預設不快取**：回應預設帶 `Cache-Control: no-store`，能快取的 endpoint 由 AI 自己打開。
- **資料衝突回 409**：唯一鍵與外鍵衝突（包括刪除被引用的資料，見 ③）、版本對不上（③；.NET 是並行衝突例外）都轉成 409。`detail` 只寫通用說明，不帶索引名稱與資料值（security.md §6）；版本對不上時說明資料已被別人修改、請重新整理。約束名稱寫進 log（不含資料值，見上），用 `traceId` 查。兩個 core 各用一個不依賴業務資料表的測試把關。
  - 新增時引用了不存在的資料，外鍵衝突一樣回 409。驗收要求回 404 時，AI 可以先查是否存在再新增；兩個請求撞在一起時，資料庫一樣保證不會寫壞。
  - 唯一鍵衝突要指出欄位時（例如「email 已被使用」），在資料表定義旁寫明這個唯一索引對應哪個請求欄位，基礎設施回 409 並在 `errors` 標出那個欄位，web 看到 `errors` 就顯示在欄位上（⑤）；沒寫對應的就是通用的 409。AI 不必先查再新增（違反 ③ 的 ORM 筆記），也不在各 slice 自己抓資料庫例外。
- **`just audit`**：用工具內建的漏洞查詢（npm 用 pnpm 的 audit，.NET 用 `dotnet list package --vulnerable`，各 stack 宣告自己的指令）列出有已知漏洞的套件，由使用者決定要不要升級。不自動升級、不讓檢查變紅、只在本機跑，不是 CI 掃描。使用者不會自己打這個指令：/build 收尾時呼叫，結果列進收尾的白話報告（C）；離線查不到就照實寫，不算失敗。
  - .NET 10 每次還原套件都會查漏洞（連間接套件），模板又開了 TreatWarningsAsErrors：上游一公布新漏洞、或離線查不到漏洞資料，程式沒改 `just check` 也會變紅，連 init 都可能建不起專案。照 NuGet 官方的做法，用 `WarningsNotAsErrors` 讓 NU1900–NU1905 維持警告，漏洞只由 `just audit` 列出。
- **不裝剛發布的版本**：pnpm 11 起預設不裝發布未滿 1 天的版本（被植入惡意程式的版本通常 1 小時內就下架），但這個預設是寬鬆模式，寫死的版號照樣會裝。frame 明寫 `minimumReleaseAge: 1440`（明寫才是嚴格模式；init 照抄 stack 寫死的版本，這條管的是安裝時才解析的間接套件）；更新 skill 提出新版本時也跳過未滿 1 天的（H）。另開 `trustPolicy: no-downgrade`，發布方式比以前不可信的版本不裝。偶爾 init 會因此停下，由維護者處理。
- **資安基線加四條**，兩個 core 都跑：回應帶 `no-store`；`X-Request-Id` 與 `traceId` 相同；請求帶了 `traceparent`，回應的編號也不是它；資料庫正常時 `/health/ready` 回 200。JSON log 與逾時從回應驗不到，只在實機驗；程式寫在受保護的檔案裡。

### G ② 設定與時間

- **啟動時驗證設定**：.NET 改用 Options 驗證、一啟動就驗（Hono 已有），不合法就拒絕啟動。web 的設定（API 位址、業務時區）也集中在一處，啟動時驗證。
- **只有設定模組讀環境變數**：Hono 用 lint 擋 `process.env`；.NET 由 `BannedSymbols.txt` 禁 `Environment.GetEnvironmentVariable(s)`，架構測試擋 Features 與 Domain 依賴 `IConfiguration`（業務程式拿 `IOptions<AppSettings>`）；web 只有 `lib/config.ts` 與根目錄的設定檔能讀。
- **可控時鐘**：業務程式只能從注入的時鐘拿時間，直接讀系統時間由 lint（Hono）或 `BannedSymbols.txt`（.NET）擋下。兩個 core 實作現成的測試句子「現在時間是…」；它的 DSL 放哪、稽核怎麼認得，在 C 決定。web 測試調不到 core 的時間，跟時間有關的規則只在 core 驗。
- **業務時區**：預設 `Asia/Taipei`，是專案常數，不開環境變數（2026-12-15 使用者決定）：init 寫進 core 與 web 的設定，`techstack.md` 記一份給設計階段。開環境變數的話 core、web 各有一個、必須設成一樣，部署時設錯一邊，算出來的「今天」和畫面上的日期就對不上；測試換的是執行環境的時區（下一條），用不到它。core 提供算「今天」的共用程式（注入的時鐘＋業務時區），AI 不自己算。畫面上的時間依業務時區顯示，輸入也依它解讀（⑤）。
- **測試刻意不用業務時區**：測試的執行環境刻意用和業務時區不同的時區（例如 UTC）。開發機和業務時區都在台北時，誤用執行環境時區的程式照樣全綠，部署到 UTC 的伺服器才壞；測試換了時區，開發機上就會紅。.NET 在 Windows 上不讀 `TZ`（只有 Linux、macOS 讀），換不了測試的時區：.NET 改成直接擋讀本機時區的寫法（`BannedSymbols.txt`：`TimeZoneInfo.Local`、`ToLocalTime()`、`DateTime.Now`／`Today` 等），FakeTimeProvider 的本機時區是 UTC（它的預設）。Hono 與 web 用 `TZ`。

### G ③ 資料存取

- **snake_case**：資料庫命名一律 snake_case，和 DBML 一致（.NET 加 EFCore.NamingConventions，Hono 用 drizzle 的 casing 設定）。
- **型別慣例**：
  - 時間存 UTC。Npgsql 拒絕寫入非 UTC 的時間，但那是存檔時才丟例外（500），所以契約的時間只收 UTC，在解析時就擋（④）。
  - 只有日期的值（到期日、生日）用日期型別：.NET 用 `DateOnly`，TS 保持 `2026-01-31` 這種字串，不轉成 `Date`。
  - 列舉存成文字：.NET 用全域設定轉成文字，Hono 用 lint 擋 PostgreSQL 的 enum 型別。
  - 金額先不定，第一個需要的功能出現時再定。
- **時間欄位與版本**：每張表都有 `created_at`、`updated_at` 與 `version`，由基礎設施自動填（時間取自注入的時鐘，`version` 每次更新加一），AI 不寫；資料庫不設 `now()` 預設值，漏填就直接失敗，不會悄悄改用資料庫的時間。一次更新多筆也要填：EF Core 的 `ExecuteUpdate` 不經過自動填的機制，模板提供會更新 `updated_at` 與 `version` 的寫法，直接呼叫 `ExecuteUpdate` 由 build 擋下（`BannedSymbols.txt`，見上面的擋用法機制）；Hono 的時間與版本由 Drizzle 在每次新增、更新時填，一次更新多筆也一樣。測試套完 migration 後直接查資料庫檢查這三個欄位，和外鍵索引的檢查放在一起。不分表的種類（2026-12-15 使用者決定，取代 12-14 的「關聯表、唯讀紀錄表在 DBML 與程式各標一處，架構測試檢查」）：那套標記只換來少兩個用不到的欄位，data-plan 卻多一個決定，AI 多一個會標錯的地方。（2026-12-17 使用者決定：`version` 與下一條的樂觀鎖只給契約有 PUT 的表——由 API 是否會更新決定，不是另標種類；唯讀／查找／只增的表不背 `version`，省掉 `ExecuteUpdate` 補 `version` 那套。`created_at`／`updated_at` 仍每張表都有。）
- **同時編輯預設擋下**（2026-12-15 使用者決定，取代 12-14 把樂觀鎖列在「不放進模板」）：PUT 送整筆時，後存的人會把先存的人的修改整筆蓋掉，測試和單人驗收都看不出來。更新時帶上讀到的 `version`，和資料庫裡的不同就回 409（①），資料不動；兩個 core 提供這種更新的共用寫法。隨父層一起改、沒有自己 `version` 的子列（例如購物車的明細），由父層的版本把關：只改到子列，父層的版本也照樣檢查、加一。契約與表單的寫法見 ④⑤。
- **刪除被引用的資料預設擋下**：外鍵預設不連帶刪除，刪除被引用的資料回 409（①）；要連帶刪除，在 DBML 的關聯寫明，程式照著設。EF Core 對必填的關聯預設連帶刪除（刪一張訂單，明細會悄悄跟著刪掉），Drizzle 預設擋下，兩個 core 剛好相反；.NET 模板把預設改成擋下。
- **外鍵都有索引**：測試套完 migration 後查資料庫，有外鍵沒索引就失敗（EF Core 會自動建，主要守 Hono）。
- **列表的篩選與排序欄位要有索引**：列表 API 會用到的篩選與排序欄位，DBML 要有對應的索引（寫進設計階段的慣例）。測試資料少，缺索引測不出來。
- **資料表的插槽**：.NET 的 `AppDbContext` 結構化，每張表用自己的設定類別、自動登記，`AppDbContext` 改成受保護。Hono 照現在的做法：`src/infrastructure/db/schema/` 一張表一個檔，`schema/index.ts` 加一行匯出。
- **交易**：不另外包一層，ORM 的交易就是唯一入口，「跨表寫入要在同一個交易裡」照舊。Hono 用 lint 擋在交易的 callback 裡用 `db`（該用 `tx`），也擋在 SQL 裡寫 BEGIN／COMMIT／ROLLBACK；.NET 的 raw SQL 由 build 擋（`BannedSymbols.txt`）。lint 用 ESLint 內建規則的設定，不是自訂規則（`重構計畫.md` §6）。
- **破壞性 migration**（刪表、刪欄位、改型別、改名）只列出來，不讓檢查變紅：經使用者同意的破壞性變更是合法的，變紅反而會誘導 AI 把它改回去。
  - `just migration` 產生時醒目列出（各 stack 宣告怎麼辨認）。
  - 既有的表新增必填欄位、選填改必填也一起醒目列出：舊資料要補值，補什麼值由使用者確認（`重構計畫.md` §5），migration 照著補。測試每次從空資料庫開始，抓不到這種問題；開發資料庫裡有驗收留下的資料時，Hono 套用 migration 會失敗、`just dev` 起不來，.NET 則悄悄填入空字串或 0。
  - 另外掃描這一輪（/build 記下的起點之後）新增或修改的 migration；修改舊的 migration 本身就列為危險。掃描寫成可以傳入起點的 just 指令，/build 收尾時呼叫（skill 只呼叫指令），結果列進收尾的白話報告（C）。
  - migration 資料夾受保護：用指令產生不跳確認，手改要使用者確認。
- **ORM 筆記**寫進兩個 core 的規範：
  - 只取需要的欄位。
  - 不先撈回來再篩選或分頁（EF Core 的 `ToList`／`ToListAsync`／`AsEnumerable` 之後、Drizzle 整批 select 之後都不再篩）。
  - 篩選條件不在欄位上包函式，以免索引失效。
  - 多筆資料用一個查詢一次讀寫，不逐筆查。
  - 不可重複的規則用唯一索引保證，不先查再新增；要指出是哪個欄位時，照 ① 寫對應。
  - 交易只包資料庫的變更；呼叫外部服務、寄通知、耗時的計算放在交易外面。
  - 更新照上面帶版本；庫存這類數量的增減，用條件式更新一次完成（例如庫存夠才扣），不讀出來再寫回。

### G ④ 契約慣例

- **分頁**：預設 offset 格式（傳 `limit`＋`offset`，回 `items`＋`total`），每頁預設 20 筆、最多 100 筆。每頁的預設與上限只寫在契約的共用參數 `Limit`、`Offset`，列表 API 都引用它們，兩個 core 照契約驗（2026-12-19 改，原本把上限寫在 core 的分頁型別裡：可以調整的參數不寫死）；兩個 core 提供分頁的寫法，排序最後一律加上 id；AI 只決定排序與篩選。cursor 格式（傳 `limit`＋`cursor`，回 `items`＋`nextCursor`）只寫格式說明，第一個需要的功能出現時再加程式。
- **長度上限**：代碼與短名稱 64、單行文字 255、多行文字 2000、陣列 100，契約與 DBML 共用。uuid、日期時間這類有固定格式的字串免填；要用其他值，在欄位旁寫原因。數字直接寫在欄位上（OpenAPI 3.0.3 的 `$ref` 旁不能加屬性），由 Redocly 規則擋。文字欄位也一律寫 `minLength: 1`，同一組規則擋：契約的必填只要求欄位存在，不寫的話空字串照收，名稱可以是空白。選填而沒值的欄位就不送（④ 的 body 慣例，2026-12-17 回歸自然語意）。單行文字（64、255 兩級）另寫 `pattern: '^\S(.*\S)?$'`，不收只有空白、前後空白與換行，同一組規則擋：web 送出前已去空白，這條擋直接打 API 的呼叫者，也讓唯一索引不會因為多一個空白就失效。
- **數字與列舉**：
  - 數字一律寫 `minimum`、`maximum`，整數另寫 `format`（int32 或 int64，和 DBML 的 `int`／`bigint` 對應），用和長度上限同一組 Redocly 規則擋。沒寫的話，超出資料庫欄位範圍的整數 Hono 會一路寫到資料庫才失敗（500），.NET 在解析時就擋下（400），兩個 core 不一致；小數超出範圍，兩個 core 都是 500。int64 的上限不超過 2^53−1（9007199254740991），否則 web（JavaScript）讀到的值會失準。
  - 列舉只收契約列出的字串。.NET 的字串列舉轉換器預設也收數字，連沒定義的值都收；列舉又存成文字，可能把 `"99"` 寫進資料庫。
- **body 的欄位與更新**：body 的欄位用 OpenAPI 自然語意：該必填的列進 `required`、選填的就可以不送、該可空的寫 `nullable`，請求與回應都一樣（2026-12-17 使用者決定，取代原本「一律列成必填、沒有值給 null」；回歸自然語意後 hey-api／NSwag 產生的型別更乾淨，§5 判斷契約結構變更改回看 `required` 清單；ProblemDetails 照 ① 與 RFC 9457）。更新一律用 PUT 送整筆，不做「沒送的欄位不改」的部分更新：.NET 用契約產生的型別分不出「沒送」和「送 null」（Hono 分得出），照這條寫兩個 core 才一致，產生的型別也乾淨。代價：之後有手機 app 時，舊版 app 不認得新加的欄位，送回整筆會被拒絕或把新欄位清掉；加 mobile 或做 API 版本時再處理。會被更新的資料，回應帶 `version`，PUT 的 body 帶回讀到的 `version`（③）。新增與更新成功都回傳整筆（含新的 `version`），表單用它重設，連存兩次不會撞到自己（⑤）。CORS 允許的方法拿掉 PATCH（security.md §4）。
- **拒絕用哪些狀態碼**：業務上的拒絕只有三種：400（欄位錯誤）、404、409（和目前狀態衝突，例如庫存不足；唯一鍵衝突、版本對不上、刪除被引用的資料也是，見 ①③）。契約不用 422 這類其他狀態碼，否則 core 要多開一種例外。這條原本只寫在 stack 規範，設計階段讀不到。401／403 跟登入一起定；413、415、429、逾時與 5xx 由基礎設施回。
- **id、時間、日期、列舉在契約的寫法**：id 一律 `format: uuid`，由 Redocly 規則擋（沒寫的話，Hono 收到 `/todos/abc` 會一路打到資料庫才失敗，回 500）；時間是 `format: date-time`，只收 `Z` 結尾的 UTC，沒帶時區或帶其他偏移的回 400（.NET 收到 `+08:00` 會一路存到資料庫才被 Npgsql 拒絕，回 500；沒帶時區的會依伺服器所在的時區解讀，開發機和 UTC 伺服器結果不同；Hono 產生的 Zod 預設就擋）；只有日期是 `format: date`，列舉是字串。
- **請求與回應都用契約產生的型別，回應只送出契約列出的欄位**（資安：直接回傳查出來的整列，會把內部欄位一起送出）：
  - .NET：測試讀 endpoint 的中繼資料，request body 與宣告的回應型別都必須是契約產生的；沒宣告回應型別也算失敗。回應一律用 `TypedResults`，回傳型別就是宣告，由編譯器保證送出的是契約型別；`Results` 由 `BannedSymbols.txt` 禁掉，用了 build 就失敗。
  - Hono：lint 擋 feature 直接引用 `zod`，schema 只能從契約套件拿。回應一律經契約的 schema 輸出，契約沒列的欄位自動去掉：TypeScript 不擋多出來的欄位，只靠型別檢查擋不住。
- **實機**（做成 real-run 的固定項目，見 ⓪）：兩個 core 收到超長字串、空字串、只有空白或前後有空白的單行文字、`limit=101`、超出範圍的整數與小數、契約沒列出的列舉值（含數字）、格式錯的 id、沒帶時區或帶偏移的時間都回 400；選填欄位不送、`nullable` 欄位送 null，兩個 core 都接受；版本對不上的 PUT 回 409，資料沒被改；欄位錯誤的 key 都是契約的路徑（例如 `items[0].name`）；回應不帶契約沒列的欄位。hey-api 與 NSwag 產生的型別要乾淨（契約放一個 int64 欄位一起看）。分頁回應用 `allOf` 的產出太囉嗦，就改成每個 API 各寫完整形狀，再用 Redocly 規則檢查格式一致。

### G ⑤ web

登入已定（2026-12-17，`重構計畫.md` §7）：core 預留 JWT Bearer（只驗章、不自發 token，測試用對稱 dev key 簽假 token），web 維持瀏覽器直連 core（不經 web 自己的伺服器），角色與權限之後再定；G ⑤ 不再被登入卡住，401／403 先有固定出口（見下），之後接真正的登入只改那一處。

- **錯誤頁、載入中與錯誤編號**：`error.tsx`、`global-error.tsx`、`not-found.tsx` 與共用的載入中畫面；錯誤畫面顯示錯誤編號（`traceId`），使用者回報問題時說得出來。連不上 core 時沒有回應，也就沒有編號。web 自己出錯（不是 core 回的錯）時，用 Next 的 `digest` 當編號，web 伺服器的 log 查得到。web 測試遇到未處理的例外也直接失敗，不只 hydration 錯誤。
- **資料一律經 TanStack Query 取**：查詢與 mutation 的設定由 hey-api 從契約產生。不用登入就看得到的頁面（目前是全部頁面）預設在伺服器先用同一份設定取一次，HTML 帶著內容送出，再由瀏覽器接手；之後做 SEO 只要加上標題、sitemap 這類新東西，不必改既有頁面（`重構計畫.md` §2）。伺服器那次失敗時，瀏覽器會再取一次，錯誤畫面一樣顯示得到錯誤編號（Next 在正式環境會藏起伺服器端丟出的錯誤細節）。伺服器先取的頁面一律在請求時才產生（Next 的 `connection()`），`next build` 不會在建置時去打 core；伺服器先取遇到 404 就回真的 404 頁（HTTP 狀態也是 404），之後做 SEO 不必改頁面。要登入的頁面怎麼取，跟登入一起定。只有查詢重試：4xx 不重試，5xx 與斷線重試；新增、修改、刪除不自動重送（請求可能已經寫進資料庫，冪等鍵不在模板裡）。讓快取失效時用產生的 key 函式、不帶參數（TanStack Query 的 key 是部分比對，一次清掉所有分頁與篩選的組合），lint 擋手寫的 `queryKey` 陣列。
- **列表頁**：分頁與篩選放在網址參數，伺服器先取的那次讀得到，按上一頁也回得去；附共用的分頁元件（照 ④ 的分頁格式）。
- **`just check` 加 web 的正式建置**：讀網址參數的元件沒包 Suspense、頁面在建置時去打 core，都是 dev 正常、`next build` 才壞（Next 文件明寫 dev 不會報）；`just check` 原本只跑 `next dev` 上的測試，看不到。正式建置的輸出放自己的目錄，不和 dev、測試互搶。
- **呼叫後端維持只有一條路**：先不寫 Server Actions 與 route handler（lint 擋）；web 要不要有自己的伺服器層，跟登入一起定。
- **錯誤解析**：ProblemDetails 轉成固定的錯誤種類（欄位錯誤、401、403、404、409、429、5xx／斷線）；回應帶 `errors` 就是欄位錯誤，不管是 400 還是 409（唯一鍵衝突標出欄位時是 409，見 ①）。401／403 先有固定出口，之後加登入只改這一處。顯示的文字一律用 `detail`（①），web 不自己編，斷線時用固定文字。
- **表單的固定寫法**：送出前去掉文字的前後空白，再用契約產生的 Zod schema 驗證；去掉後是空的選填欄位就不送（④）。送出中停用送出按鈕，避免重複送出。伺服器回的欄位錯誤，key 就是契約的欄位路徑，直接顯示在對應欄位。欄位錯誤以外的錯誤（404、409、429、5xx、斷線）在表單上一個共用的位置顯示 `detail`，附錯誤編號，不讓每張表單各做一套。更新表單帶著讀到的 `version` 送出；版本對不上時，core 的 `detail` 會說明資料已被別人修改、請重新整理（①③）。存檔成功後用回應的整筆重設表單（含新的 `version`，④），連存兩次不會撞到自己。介面預設繁體中文（多語系照舊不放進模板），模板設好 Zod 內建的繁中訊息（`zhTW`）。表單套件在這段動手前列給使用者確認（推薦 TanStack Form：直接接受 Zod schema，欄位路徑寫法和錯誤回應的 key 一樣；React Hook Form 要多裝轉接套件，路徑寫法也不同）。
- **時間顯示與輸入**：共用元件依業務時區（②）與 `zh-TW` 顯示，時區和語系都寫死，伺服器先產生的頁面和瀏覽器接手後印出的一樣（2026-12-15 使用者決定）。原本依瀏覽器的時區：伺服器不知道瀏覽器在哪個時區，兩邊印出的時間不同，React 會報 hydration 錯誤；部署的伺服器預設語系通常是英文，也一樣對不上。開發機的伺服器與瀏覽器都在台北，測試全綠，部署到 UTC 的伺服器才壞，所以 web 測試的伺服器與瀏覽器改用和業務時區不同的時區（②），web 測試遇到 hydration 錯誤也直接失敗。只有日期的值維持字串，顯示時不做時區換算；web 也提供依業務時區算的「今天」。輸入也依業務時區：表單輸入的時間（例如「14:00」）由共用函式依業務時區轉成 UTC 再送出，不照瀏覽器的時區。
- **web 的資安**：web 基線加一條「首頁回應帶有資安標頭」（security.md §3、§4），現在只靠 `next.config.ts` 受保護，沒有測試。lint 擋 `dangerouslySetInnerHTML`（shadcn 產生的元件除外），防 XSS。

## C. pipeline（1B）

- **修衝突**：
  - 稽核每一端各跑一次（`specs/truth/features/<端>/`）。
  - ui-plan 只在 /specify 跑，輸入是 spec、驗收 Gherkin 與既有 truth。/build 發現缺雛形時當成 ③ 處理，停下來問使用者。
  - 誰決定：在 `_shared` 放一張共用表。需求與業務規則問使用者；技術問題由 AI 決定並揭露，包括介面數、模組、API 與資料設計、隨已審驗收而來的修改與刪除、refactor 範圍。使用者審過的驗收 Gherkin 就是確認依據。例外（2026-12-13）：會改到 `techstack.md` 的（新的框架、資料庫或外部服務、任何版本變更、需求跟骨架架構衝突）停下來用選擇題問使用者。例外二（2026-12-14）：規格結構變更先給使用者確認（見下一條）。各 skill 裡其餘要停下來問技術問題的條文全部刪除。
  - 規格結構變更的確認（2026-12-14 使用者決定，觸發條件見 `重構計畫.md` §5）：API 與資料設計做完、寫介面 Gherkin 前，有新增資料表、破壞性資料變更或契約結構變更，就停下來列出白話摘要與實際 diff 給使用者確認；實作途中碰到也停。/build 收尾時用白話列出這一輪改了哪些規格；同一份報告也列出有已知漏洞的套件（`just audit`）與這一輪有風險的 migration（破壞性的、要先處理舊資料的；G ①③，skill 只呼叫 just 指令），只列出、不讓檢查變紅。
  - techstack.md 只有一份格式（init 產生的那份），technical-research 只在需要新技術時提出選項，使用者決定後才增修。
  - 實作途中發現資料結構要改，一律回 data-plan 先改 DBML（併入 ② 交回上游）。
  - green 的規則換成一句：「最小程式是實作規則本身，不是讓這一筆範例通過。不寫死、不放寬斷言、不 mock 自己的程式或資料庫、不加用不到的抽象層。」
  - /build 最後一步是 `just check` 全綠。
  - /build 鏈的 skill 改成回報給呼叫它的 skill（意圖的「乾淨交棒」；原 `重構計畫.md` §10 的待定項，2026-12-13 定案）。
- **砍流程**：
  - truth-delta 不再手寫：/build 開始時記下 base commit，改了什麼一律用 `git diff <base> -- specs/truth` 計算。續跑時看 diff 和測試結果，不看勾選紀錄。
  - tasks.md 縮成一份清單：每個 feature 檔一行（紅 → 綠 → 重構），最後一行跑全部測試。/specify 仍用它判斷要開新一輪還是修訂。
  - 保留 §6 的三道關卡：
    1. 先紅再綠，而且紅的原因必須是 assertion 失敗或產品行為不對。
    2. 測試寫完後另開一個 Claude 審「測試是否照 DSL」，整輪只審一次。
    3. 轉綠後 refactor。
  - 拿掉每條 DSL 各開一個 subagent、每類產物各一道 quality gate，以及 Foundational 的「只做／不做」。
  - 合併：implement、bdd、tasks 併成 implement；gherkin-and-dsl 併入 dsl-refine；clarify 改成 `_shared` 文件；刪除 truth-delta skill；stack-onboard 移出 plugin。合併後共 13 支 skill。
  - spec 模板縮成三塊：故事、規則與邊界、關鍵實體。範例只留電商一套，兩套電商範例樹各留一個精簡的小範例（`重構計畫.md` §11 C3）；規則裡其他領域的例子改成通用寫法或電商。現有範例的 NFR-002「時間戳採用終端本機時間」不要帶過去：時間怎麼存與顯示照 G ②③⑤（存 UTC、依業務時區顯示與輸入、「今天」依業務時區算），spec 只寫業務上的時間規則。
- **skill 的新寫法**（2026-12-14 使用者決定，`重構計畫.md` §5）：C 改到的 skill 改成先判斷關卡、再載入那一關的資料，主檔只留觸發時機、嚴格規則、邊界案例、標準產出四塊；沒改到的跟著實戰收斂。
- **框架附的測試句子**：G ② 的「現在時間是…」要有對應的 DSL，否則稽核腳本會當成漏寫。DSL 放哪、稽核怎麼認得，在這裡決定。
- constitution 統一為「存在才讀」。

## D. 註解與文件

- 註解：模板只在「不寫會被改壞」的地方留一行原因，其餘刪除。typescript.md、csharp.md 各加兩行：「註解只寫為什麼」，以及「淺巢狀、提早 return、一個函式只做一件事」。
- stack 規範：lint 或骨架已經擋下的規則不再寫成長文（兩個 core 的差異表 F 已刪）。2026-12-17 使用者決定併進精簡 G 一起做：`typescript.md` 砍掉 lint 已擋的段（type vs interface、禁 enum、const/let、箭頭函式、命名），留 §7 分層 Result、§8 副作用、§14 Node 直跑雷；`csharp.md` 砍 sealed／現代語法／命名／SOLID 表（analyzer 已擋），留 §9 例外階層、§10 EF Core 筆記。
- CLAUDE.md 縮到十幾行；刪除已執行完的計畫文件（git 歷史保留）。
- 各批完成後同步更新 `重構計畫.md`。

## E. 驗收

第 2 次試跑：init → /specify → /build → 全綠，並實際用 `just dev` 操作成品；另跑 2 個 eval。（2026-12-17 使用者決定「提前 E」：執行順序改成 精簡 G → C → E → H，E 緊接在 C 之後，用更精簡的 G 更快到真實驗收，再用 E 的回饋收 H。）

另外觀察：實作途中有沒有繞過 data-plan 直接改資料結構（DBML 與程式對不上）；受保護骨架、加套件與規格結構變更的確認會不會太常跳出來。

版本提案（2026-12-13 使用者決定先不升）：TypeScript 7 等 typescript-eslint 支援；.NET 11 要整個 .NET stack 一起換。E 試跑完用 H 的 skill 評估。

## H. 更新技術的 skill（2026-12-15 使用者決定，見 `重構計畫.md` §7）

目標：什麼時候更新技術由使用者決定：要更新時才跑這個 skill，平常不查也不主動提出（取代 init 建專案時查最新版與列出新主版號）。

- **範圍**：只更新 SpecForge 的 stack 模組，包括套件、版本與模板程式（骨架、規範）。已建好的專案不管，照舊不跟著 plugin 更新（`重構計畫.md` §8）。
- **版本寫死在 stack 模組**（2026-12-15 使用者決定，取代 2026-12-12 的「建專案時才查最新版」）：stack 模組直接寫精確版號，就是上次 real-run 驗證過的版本；init 照抄、不上網查，只有跑這個 skill 時版本才會變。專案自己下載的（npm 與 NuGet 套件、Docker 映像、dotnet 工具、pnpm）都寫精確版號；使用者電腦上要裝的工具（Node、.NET SDK）照舊只寫下限與允許的範圍。新專案直接用到的套件因此都是驗證過的版本；代價是沒跑 skill 的期間，新專案用的是較舊的版本，有漏洞時產品的 `just audit` 會列出。
- **查什麼**：
  - 新版本：stack 寫死的每個版本有沒有更新的版本（npm 與 NuGet 套件、Docker 映像、dotnet 工具、pnpm，以及 Node 與 .NET SDK 的下限）；修補版、次版、主版都列，主版另外標出。發布未滿 1 天的版本跳過（G ①）。
  - 替代技術：已用的技術是否還有人維護、官方是否改推薦其他做法。有明確證據（官方公告或文件、停止維護的紀錄）才提出，附上來源。
- **怎麼問**：逐項用選擇題列給使用者：沿用、更新或替換，附上要改的地方、風險與推薦。
- **怎麼改**：照官方的升級說明（用 Context7 查新版本的文件）改 stack 模組寫死的版本、骨架與規範。替換技術時，`stack.ts` 的宣告、受保護路徑與規範一起改，照樣要符合 `docs/adding-a-stack.md` 的合格清單（對齊契約、通過資安基線與自己的檢查）。
- **怎麼驗**：`scripts/real-run.ts` 兩個 core＋web 全綠，含 ④ 的固定探測（G ⓪）；靜態檢查（`node --test`、check-skills、check-registry）也要綠。
- **放哪裡**：維護者用，放 SpecForge repo 的 `.claude/skills/upgrade-stacks/`，不隨 plugin 發給產品專案；只能由使用者叫用（`disable-model-invocation: true`）。寫法照 `重構計畫.md` §5 的 skill 寫法，先判斷在哪一關（盤點、提案、修改、驗證、回報）。skill 本身不寫技術名稱：查版本、改版本是確定性的工作，寫成 script，各 stack 模組提供查詢方式；判斷替代技術才由 AI 做。
- **連帶修改（2026-12-17 ＝「線一」，§7 已核准、與 G 無依賴，先做）**：init 拿掉查版本與鎖版的程式，改純照抄精確版號；查詢移到這個 skill 的 script——走平台原生 `pnpm outdated`／`dotnet list package --outdated`，刪掉自寫的 `npm.ts`／`nuget.ts` 查詢，Docker 映像主版號沒有原生 outdated、`docker.ts` 留一小段，`init.ts outdated` 也併進來；也不再列出新版本；check-registry 改成檢查 stack 只寫精確版號；`docs/adding-a-stack.md`、init 的 SKILL.md 與 CLAUDE.md 跟著改。Docker 死機期間只能跑靜態檢查（`node --test`、check-skills、check-registry）驗證，real-run 待有 Docker 的機器。/build 照舊不改任何版本，碰到只有新版才解決得了的問題就停下來提出（`重構計畫.md` §7）。

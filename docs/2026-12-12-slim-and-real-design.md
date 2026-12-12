# 減重與真實性改造（2026-12-12 定案）

來源：三份外部 review，逐條核對並由 subagent 實驗驗證。使用者決定：**1B**（修衝突並砍流程）、直接在 `main` 上做、init **一開始就檢查環境**。註解採 B：只在「不寫會被改壞」的地方留一行原因。

原則：

- 用最少內容把 AI 導到對的路。硬性約束只放在產品上（lint、架構測試、真實環境測試、Tier 1 smoke），不放在流程文件上；不加文件格式稽核。
- 固定、可重現的工作交給 script，需要判斷的才交給 AI。
- lint 或骨架已經擋下的規則，tech-spec 不再寫成長文。
- 模板用高槓桿的現代寫法：優先用平台原生的新機制（例如 pnpm catalog、`devEngines`、原生版本範圍），不自造機制（使用者 2026-12-12）。

執行順序：A → F → D 的清理（多餘註解、過期文件；使用者 2026-12-12 要求提前）→ B → C → D 其餘 → E。A 先做，因為之後每批都用它建全新專案來驗證；F 緊接在 A 之後，因為它要搬動 A 剛做好的模板與 init。每批合併前派 subagent 審查該批改動。

## 進度（2026-12-13）

- 2026-12-13 使用者對照意圖（`重構計畫.md` §1.1）檢查後定案：新增 F，並補進 B、C、E（見各節）。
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
- D 的清理：A 沒動到的模板檔註解已清（B 會改寫的檔案留給 B），CLAUDE.md 已縮。待做：
  - A 動過的模板檔註解（csproj、`pnpm-workspace.yaml`、justfile、frame `.gitignore`）；`typescript.md` 補兩條原則。
  - 刪除已執行完的計畫與設計文件（`docs/plans/`、四份 2026-12-08～12 的 brick 設計、`skill-slim-design.md`）。刪前先搬：Hono `onError` 會丟掉 `HTTPException` 自帶標頭（接 auth 時處理）→ `hono-api.md`（「不做兩 core 比對工具」已寫進 `重構計畫.md` §7）。
  - 這些做完後：全新專案實機驗證、subagent 審查、commit。

## A. init 改成 script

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

- **目錄**：plugin 根目錄 `stacks/`，`frame/` 加上 `core/dotnet/`、`core/hono/`、`web/nextjs/`，各自放 `stack.ts`、`skeleton/` 與規範。`skills/init/templates/` 與 `tech-specs/` 併進來；共通規範（security、typescript）依適用範圍歸 frame 或各 stack。
- **skill 不碰技術**：清掉 skill 裡的技術名稱（讀規範順序、implement 規則的例子、implement 完成條件裡的 `npx @redocly/cli`、STANDARDS.md 與範例的 Playwright、init 的 C# namespace），刪除 `_shared/tech-reference-reading-order.md`。skill 只用端、`specs/truth/`、`techstack.md` 與 `just` 指令。
- **規範依路徑載入**：init 把所選 stack 的規範複製進專案 `.claude/rules/`，每份標上 `paths:`（例：`services/core/**`）。
- **init 只剩通用流程**：npm 與 NuGet 的版號查詢、改寫搬進 stack 模組（npm 由 frame 提供，NuGet 由 .NET 提供）；只屬於某個 stack 的 `allowBuilds` 搬進該 stack。
- **資安基線一份**：core 的 smoke／資安基線 Gherkin 只在 frame 放一份，各 core 的 runner 指向它；`check-registry` 的逐字比對拿掉。
- **兩個 core 的差異表**：刪除前逐項確認有沒有用戶端依賴，有的寫進契約或資安基線，沒有的直接刪。
- **受保護骨架**：`stack.ts` 列出受保護路徑，init 寫進專案 `.claude/settings.json` 的 `ask` 權限規則；lint 關掉用註解停用規則的功能。
- **`just check`**：init 依各 stack 的檢查清單產生，一次跑完 lint、型別檢查、架構測試與 BDD 測試。
- **版本清單**：npm 全部進 pnpm catalog（strict 模式），.NET 改用 Central Package Management；`/build` 途中才會裝的套件由 stack 模組事先列出、一起鎖定；`techstack.md` 不寫版號。init 建專案時列出有新主版號、stack 還沒跟上的套件，另加一個不建專案也能查的維護者指令。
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
  - Redocly 改成專案內 pin 版的 devDependency，不再用 `npx` 臨時下載。
- **.NET 測試改成動態清表**：比照 Hono，但排除 migration 歷史表。
- **限流預設**：兩個 core 都改成「整個實例每秒 100 次」的洪水保護，可用環境變數調整；同時修正 Program.cs 裡錯誤的說明。
- **shadcn 元件不套 house style**：Tailwind 與 shadcn 照原決定由 /build 按功能安裝。骨架先讓 `components/ui/**`（shadcn 產生的元件）不套 house style 的兩條規則，並實測加入 shadcn 元件後 lint 與型別檢查仍會過。
- **小修**：.NET 的 `CORS_ORIGIN` 為空字串時拒絕啟動，與 Hono 一致。

## C. pipeline（1B）

- **修衝突**：
  - 稽核每一端各跑一次（`specs/truth/features/<端>/`）。
  - ui-plan 只在 /specify 跑，輸入是 spec、驗收 Gherkin 與既有 truth。/build 發現缺雛形時當成 ③ 處理，停下來問使用者。
  - 誰決定：在 `_shared` 放一張共用表。需求與業務規則問使用者；技術問題由 AI 決定並揭露，包括介面數、模組、API 與資料設計、隨已審驗收而來的修改與刪除、refactor 範圍。使用者審過的驗收 Gherkin 就是確認依據。例外（2026-12-13）：會改到 `techstack.md` 的（新的框架、資料庫或外部服務、任何版本變更、需求跟骨架架構衝突）停下來用選擇題問使用者。各 skill 裡其餘要停下來問技術問題的條文全部刪除。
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
  - spec 模板縮成三塊：故事、規則與邊界、關鍵實體。範例只留電商一套；規則裡其他領域的例子改成通用寫法或電商。
- constitution 統一為「存在才讀」。

## D. 註解與文件

- 註解：模板只在「不寫會被改壞」的地方留一行原因，其餘刪除。typescript.md、csharp.md 各加兩行：「註解只寫為什麼」，以及「淺巢狀、提早 return、一個函式只做一件事」。
- tech-spec：lint 或骨架已經擋下的規則不再寫成長文（兩個 core 的差異表在 F 處理）。
- CLAUDE.md 縮到十幾行；刪除已執行完的計畫文件（git 歷史保留）。
- 各批完成後同步更新 `重構計畫.md`。

## E. 驗收

第 2 次試跑：init → /specify → /build → 全綠，並實際用 `just dev` 操作成品；另跑 2 個 eval。

另外觀察：實作途中有沒有繞過 data-plan 直接改資料結構（DBML 與程式對不上）；受保護骨架的確認會不會太常跳出來。

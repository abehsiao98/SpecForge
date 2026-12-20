# 新增 stack（維護者）

把一個新 stack 加進 `/specforge:init` 的選項：在 `stacks/<端>/<id>/` 加一個目錄。init、skills、hooks 都不用改（registry 的說明在 `stacks/registry.ts` 開頭）。每個專案都有的東西在共用層 `stacks/shared/`（依領域分資料夾），stack 只放自己特有的。這是維護 plugin 的工作；使用者跑 init 時不會新增 stack。

## 目錄內容

- `stack.ts`：`export default { … } satisfies StackDefinition`（型別在 `stacks/registry.ts`）。
  - `languages`：程式用的語言（`stacks/shared/languages/` 底下的資料夾名，例如 `typescript`、`csharp`）。init 只把專案用到的語言的規範與設定放進專案；還沒有的語言照下方「新增語言」先加。
  - `slot`、需要的工具（init 一開始就檢查每個 stack 的工具，缺一項就停，不論使用者選哪個：這裡列的每個使用者都要裝）、安裝與檢查指令、techstack.md 的片段（不寫版號；npm 以外的套件要寫版本清單在哪個檔案）。
  - `verify`：lint、型別檢查、架構測試、BDD 測試；init 建專案時逐一執行，`just check` 也是跑這些。跑 scenario 的檢查要寫 `count`：`pattern` 的第 1 組抓通過數，`sample` 放一行 runner 實際印出的摘要（靜態測試用它驗 pattern）。0 個算失敗。
  - 指令需要固定的環境變數時寫在 `env`。
  - `dev`：這一端的開發伺服器，`just dev` 先起開發用資料庫（共用層 `database` 的 `compose.yaml`），再同時跑各端的 `dev`。core 另寫 `migration`（core 擁有資料庫）：`add` 是 `just migration <名稱>` 跑的指令，`{{name}}` 是 migration 名稱；`files`（扣掉 `except`）是從 slot 起算、哪些檔案是 migration 的 glob，工具另寫的快照、journal 不算；檔案裡後半段是復原時（EF Core 的 `Down`），`until` 寫變更到哪裡為止；`risks` 是會刪改資料或要先處理舊資料的寫法（刪表、刪欄位、改名、改型別、選填改必填、既有的表加必填欄位、唯一鍵或外鍵；同一個 migration 建的表還沒有資料，它的鍵不算），各一個正則與白話說明。`just migration` 產生後、`just migration-report <起點>` 都照它列出（只列出、不擋）；migration 資料夾列進 `protected`。開發環境啟動時要自動套用 migration，測試也從 migration 建資料庫，不另外建表；PostgreSQL 映像讀 `compose.yaml`。`dev` 不和 `test`、`verify`、`testServer` 共用建置輸出：執行中的程式可能鎖住自己的檔案，而 `just dev` 開著時 `just check` 也要能跑。
  - core 也寫 `testServer`，前端的測試用 `just core-for-tests` 起它：`run` 在專案根目錄執行，`env` 讓它聽 port 5100、連 `compose.yaml` 的 `db-test`（localhost:5433，每次重建）、允許 `http://localhost:3100` 呼叫，並在啟動時套用 migration。前端的測試在每個 scenario 前清空 `public` 裡的表，只留名稱以 `__` 開頭的，所以 migration 歷史表要放在 `public` 以外，或名稱以 `__` 開頭。
  - `protected`：從 slot 起算的 glob；以 `/` 開頭的從專案根目錄起算，用來保護 `root/` 的檔案。init 寫進專案的 `.claude/settings.json`，Claude Code 改這些檔案前會先問使用者。至少包含資安管線、執行資安基線的步驟、測試 harness、從契約產生程式的設定，以及 lint、型別、架構測試的設定；不要包含 /build 日常要改的檔案（例如資料表定義、step 共用的狀態）；/build 每個功能都要做的事（例如註冊新的 handler）要讓骨架自動處理。以 `**/` 開頭的 glob 連還不存在的檔案也保護：能關掉 lint 或 analyzer 的設定檔（例如 .NET 的 `**/Directory.Build.*`）用這種寫法。共用層已保護任何深度的 `package.json`，以及語言的設定：TypeScript 的 ESLint、Biome、tsconfig，C# 的 `.editorconfig`、`.globalconfig`。
  - `packageCommands`：這個 stack 自己的套件工具裡，會加套件或升版本的指令，寫法同 Claude Code 的 Bash 權限規則（`*` 比對任意文字）。init 寫成 Bash 與 PowerShell 兩種 `ask` 規則（Windows 上 Claude 也用 PowerShell 跑指令），執行前先問使用者。只有一個 `*`、而且是結尾的 ` *` 時，也會比對到不帶參數的指令：不想擋不帶參數的就寫兩個 `*`（例如 `pnpm* install *`）。pnpm 與 npm 的共用層已列。
  - `audit`（可省略）：列出這個 stack 的套件裡有已知漏洞的指令，`just audit` 從專案根目錄照順序跑；共用層已有 `pnpm audit`，npm 以外的生態系才要寫。只列出、不改版本；一行失敗不擋下一行，`just audit` 也不算失敗。
  - `ignore`：骨架在本機可能有的建置與測試輸出（例如 `bin`、`obj`），init 不複製。不含 `/` 的比對任何深度的名稱，含 `/` 的比對從骨架根目錄起算的路徑。
- `skeleton/`：init 複製到 slot。專案名稱與業務時區寫成變數（清單見 `skills/init/scripts/init.ts` 的 `projectValues`）。建置與測試輸出寫在骨架自己的 `.gitignore`；共用層的 `.gitignore` 只放共通的項目。
- `root/`（可省略）：init 複製到專案根目錄，放工具只在那裡找的檔案（例如 .NET 的 `global.json`：dotnet 從執行指令的目錄往上找）。和專案裡任何其他檔案同路徑（不分大小寫）時，init 與 check-registry 都會報錯。
- `rules/`：這個 stack 的規範（Markdown）。init 複製到專案的 `.claude/rules/<端>/`，並加上 `paths: <slot>/**`，碰到 slot 裡的檔案時自動載入。不寫 frontmatter，也不連結其他規範檔（複製後路徑會斷）；要提到就寫檔名。專案名稱一樣寫成變數（例如 `@{{PROJECT_NAME}}/contracts`）。不拿別的 stack 比較：各 stack 只對齊契約與資安基線。語言共通的寫法不寫在這裡（在共用層的語言規範），只寫這個 stack 特有的做法（框架、資料夾、骨架的寫法）。npm 以外的套件，規範要寫版本清單在哪、沒列的套件要先問使用者（npm 的部分 `typescript.md` 已寫）。
- `probe/`（core 必備）：real-run 固定探測的實作，照 /build 的寫法實作 `scripts/probe/` 的契約（資料表與 endpoint，路徑相對於 slot；專案名稱一樣寫成變數）。init 不複製它：real-run 在全新專案裡把它和探測的契約加進去、產 migration，跑完 `just check` 再起 core 送 `scripts/probe/probe.ts` 的輸入。

## 新增語言

stack 用到共用層還沒有的語言時，加 `stacks/shared/languages/<語言>/`：`rules/` 放用這個語言就要遵守的寫法（frontmatter 寫 `paths:`，例如 `**/*.py`），`skeleton/` 放專案根目錄的設定（例如 lint 規則），`module.ts`（可省略）寫它保護的設定檔與 npm 版本（`fills.CATALOG`）。框架的做法留在 stack。

## 合格條件

1. **對齊契約**：照 `specs/truth/contracts/openapi.yaml` 產生程式（例如從契約生成 DTO 或 Zod），錯誤回應是契約的 `ProblemDetails`。契約一改，plugin 的 hook 跑 `just generate`（各 pnpm 套件的 `generate`；`pnpm install` 與 `just check` 也會跑）：自己從契約產生程式的 stack 要接在這裡，或像 .NET 在建置時重產，不靠人記得手動跑。
2. **通過資安基線**：runner 讀 `specs/baseline/<端>/**` 的 feature（在共用層的 `shared/baseline/` 只有一份，stack 不另放 feature），步驟自己實作。基線的條文見 `stacks/shared/security/rules/security.md`。core 的基線還有時鐘（`clock.feature`）：業務程式只從注入的時鐘拿時間，測試用「現在時間是 "yyyy-MM-dd HH:mm"」（業務時區）設定它；測試的執行環境用和業務時區不同的時區，換不了時區的執行環境改成擋掉讀本機時區的 API。資料慣例（`data-conventions.feature`）查套完 migration 的測試資料庫，測試自己建的 schema 名稱用 `_probe` 結尾，它不查；時間與版本（`row-stamps.feature`）用測試自己在 `row_probe` schema 建的表，照 slice 的寫法新增、更新：表名、欄位名和 ORM 的設定都用 app 自己的（app 的命名或自動填的設定被拿掉時，這裡要紅）。
3. **照契約收送**：body、path、query 照契約讀（型別、範圍、長度、pattern；path、query 沒送的照契約給預設值），不合的回 400、`errors` 的 key 是契約的欄位路徑（陣列裡的 null 也標出位置，例如 `lines[0]`）；列舉只收契約的字串，時間只收 `Z`；回應只送契約列出的欄位，選填沒值就不送。契約用 api-plan 的拆檔（`groups/`、`components/`），讀不了拆檔的產生器改讀 `redocly bundle` 打包的單一檔。real-run 的探測就是檢查這些。
4. **自己的 lint、型別檢查與架構測試**：程式碼不能用註解關掉規則（ESLint 的 `noInlineConfig`、.NET 的 `SuppressionTests`）；要調整只能改受保護的設定檔。語言的規則照共用層那份：TypeScript 的 stack 的 `biome.json` 寫 `"extends": "//"`（繼承專案根目錄那份），只加自己的 `files.includes` 與框架需要的設定；C# 的 stack 在 build 時強制專案根目錄 `.editorconfig` 的規則（警告當錯誤），自己的設定寫在 slot 的 `.editorconfig`，不寫 `root = true`。
5. **版本只在一份清單**：
   - npm 套件：`package.json` 一律寫 `"catalog:"`，版本寫在 `stack.ts` 的 `fills.CATALOG`（init 把共用層各領域與各 stack 的 `CATALOG` 併進專案 `pnpm-workspace.yaml` 的 catalog）。共用層已列的不要重列；兩個不同端的 stack 都要的套件，搬進用到它的共用領域（例如 TypeScript 的工具鏈在 `languages/typescript`）。依賴的 build script 要不要跑，寫在 `fills.ALLOW_BUILDS`（未列出者 pnpm 直接報錯）。
   - 其他生態系：stack 自己提供 `packages`（`PackageSource`：`holds` 說哪些檔案由它管、`ranges` 找出裡面還寫成範圍的版本），例如 .NET 的 `nuget.ts` 讀 Central Package Management 的 `Directory.Packages.props` 與本機工具清單 `.config/dotnet-tools.json`，版本寫精確版號（例如 `10.0.16`）。
   - Docker 映像：共用層 `database` 的 `compose.yaml` 寫精確的 `主.次` 標籤（`postgres:17.12`）；core 的測試讀這裡的映像，不另寫版本。
   - 版本一律寫**精確**版號（不是範圍）：就是上次實機驗證過的版本。`init` 照抄、不上網查、不自動升級（`check-registry` 會擋任何範圍）。要查新版或升級，跑維護者的 `/upgrade-stacks`。/build 之後才會裝的套件也先列進來，一起寫死。
   - 跟框架綁死的套件，精確版號要落在框架的主版號內（例如 net10.0 配 `10.0.x`）。
6. **前端的測試打真的 core**：測試自己起 `just core-for-tests` 與前端（web 用 port 3100），不攔截、不假造後端回應；每個 scenario 前清空測試資料庫，一次只跑一個 scenario，跑完以 `just db-test-stop` 移除它（每個專案的測試資料庫都用 port 5433）；`just dev` 開著時也要能跑。呼叫後端只用由契約生成的 client（security.md G-1）。

## 驗證

1. `node --test "scripts/*.test.ts"` 與 `node scripts/check-registry.ts` 要綠。
2. 實際建一次：core 跑 `node scripts/real-run.ts --core <id>`（建全新專案、加上探測、跑完所有檢查與 `just check`、確認 git 乾淨，再起 core 送探測的輸入）。其他端對每個 core 各建一次：`node skills/init/scripts/init.ts create "Stack Check" --core <core> --<端> <id> --dir <空目錄>` 要整個跑完，產生的專案裡 `just check` 要綠。real-run 假設 core 以外的端都只有一個 stack；某一端加了第二個 stack，real-run 也要擴充成每個 stack 都建得到。
3. 版本寫上次實機驗證過的精確版號即可；要查有沒有新版或升級，跑維護者的 `/upgrade-stacks`（`.claude/skills/upgrade-stacks/`），平常新增 stack 不需要。
4. 交給使用者審：附上骨架與檢查結果，使用者核可後才 commit。
5. 找不到能真的跑 BDD 的做法，就停下來說明，不要用假的 harness 讓檢查變綠。

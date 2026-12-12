# 減重與真實性改造（2026-12-12 定案）

來源：三份外部 review，逐條核對並由 subagent 實驗驗證。使用者決定：**1B**（修衝突並砍流程）、直接在 `main` 上做、init **一開始就檢查環境**。註解採 B：只在「不寫會被改壞」的地方留一行原因。

原則：

- 用最少內容把 AI 導到對的路。硬性約束只放在產品上（lint、架構測試、真實環境測試、Tier 1 smoke），不放在流程文件上；不加文件格式稽核。
- 固定、可重現的工作交給 script，需要判斷的才交給 AI。
- lint 或骨架已經擋下的規則，tech-spec 不再寫成長文。

執行順序：A → B → C → D → E。A 先做，因為之後每批都用它建全新專案來驗證。每批合併前派 subagent 審查該批改動。

## A. init 改成 script

- `skills/init/scripts/init.ts`：
  - `probe`：一次檢查所有 stack 需要的工具（node、pnpm、docker、git、just，以及各 core 自己的，例如 .NET SDK 10），回報每個 stack 能不能用、缺什麼、怎麼裝。.NET 要有主版號 10 的 SDK：只裝 SDK 11 跑不了 net10.0 的測試。
  - `names`：由專案名稱衍生英文代號、C# namespace、開發資料庫名稱；衍生不出英文代號時由使用者另給。
  - `create`：複製骨架、代入專案名稱，組出 justfile、`techstack.md`、`PREREQUISITES.md`，安裝後跑各 stack 的檢查（0 個 scenario 算失敗），最後 `git init` 並建第一個 commit（目錄原本就是 git repo 時不 commit）。不覆寫任何既有檔案。
- init 的 SKILL.md 只剩五步：
  1. 跑 probe，缺共用工具就停，並給安裝方式。
  2. 讓使用者選 core：每個選項標「本機可用」或缺什麼，不標推薦；選了缺工具的就停，並給安裝方式。
  3. 問專案名稱，把衍生值與各端 stack 一次列給使用者確認。
  4. 跑 create。
  5. 回報。
- stack 清單改成 TS 資料（`skills/init/scripts/stacks.ts`），內容包括 slot、所需工具、測試、安裝與檢查指令、techstack 內容。
  - 刪除 `profile.md`：init 不再解析 Markdown；裡面的說明 tech-spec 都已有（唯一缺的 `DotnetApi.sln` 不可刪的原因補進 `dotnet-api.md`）。
  - `check-registry.ts` 只留 script 管不到的檢查：stacks.ts 與模板目錄一一對應；同一端各 stack 的 smoke feature 逐字相同（含同一 stack 內不得有同名 feature）。
  - `stack-onboard` 改成維護者文件 `docs/adding-a-stack.md`。
- 版號直接寫在模板裡，一律是驗證過的精確版號。
  - `scripts/bump-versions.ts` 依每個套件的範圍升版（同主版號取最新、EF 對齊 .NET 主版號…），升完用 init script 為每個 core 建新專案跑全套檢查。模板出現沒有範圍的套件就拒絕升版。
  - 刪除所有 `PLACEHOLDERS.md`，模板只剩專案名稱類的 placeholder。`PREREQUISITES.md` 改由 init 依所選 stack 產生。
- pnpm：根目錄 pin `packageManager`（pnpm 會自動切到該版本，安裝結果一致），下限 10.26 是自動切換被關掉時的保險（`allowBuilds` 從這版起生效）。just 改成必要工具，因為 `just dev` 是使用者驗收成品的入口。

## B. 產品本身的真實性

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
  - 誰決定：在 `_shared` 放一張共用表。需求與業務規則問使用者；技術問題由 AI 決定並揭露，包括介面數、模組、API 與資料設計、隨已審驗收而來的修改與刪除、refactor 範圍。使用者審過的驗收 Gherkin 就是確認依據。各 skill 裡要停下來問技術問題的條文全部刪除。
  - techstack.md 只有一份格式（init 產生的那份），technical-research 只在需要新技術時增修。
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
- tech-spec：lint 或骨架已經擋下的規則不再寫成長文；刪除兩個 core 的差異表。
- CLAUDE.md 縮到十幾行；刪除已執行完的計畫文件（git 歷史保留）。
- 各批完成後同步更新 `重構計畫.md`。

## E. 驗收

第 2 次試跑：init → /specify → /build → 全綠，並實際用 `just dev` 操作成品；另跑 2 個 eval。

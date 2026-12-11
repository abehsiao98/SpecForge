---
name: init
description: 建立新產品專案的骨架。檢查工具鏈、詢問專案名稱，依 registry 選定各端 stack（某端有多個 stack 時讓使用者選），複製專案外殼 frame 與所選骨架，依各 stack 的 profile 組合前置需求、測試指令與已回答三個基礎問題的 specs/truth/techstack.md，安裝依賴後以各 stack 的 Verify 驗證。專案開始時執行一次。
user-invocable: true
disable-model-invocation: true
---

# Init

`init` 是新專案的起點，只執行一次。技術棧由 registry（`TEMPLATES/stacks/<端>/<id>/`）驅動；某端只有一個 stack 時自動選定，不問技術選擇題。要問使用者的只有專案名稱，以及某端有多個 stack 時的選擇。stack 專屬的東西（安裝與驗證指令、測試指令、techstack 內容）全由各 stack 的 `profile.md` 提供，init 只負責組合，不寫死任何 stack。新增 stack 屬維護期（`stack-onboard`），init 不提供。

骨架素材放在 `${CLAUDE_PLUGIN_ROOT}/skills/init/templates/`（以下簡稱 `TEMPLATES`）：

| 路徑 | 內容 | 目的地 |
| --- | --- | --- |
| `TEMPLATES/frame/` | 與 stack 無關的專案外殼：pnpm workspace 根檔、`packages/*`、`specs/truth/contracts/` 空殼、`.claude/constitution/README.md`、`justfile`、`PREREQUISITES.md`、`PLACEHOLDERS.md`（外殼與共用 TS 工具鏈的版本） | 專案根目錄 |
| `TEMPLATES/stacks/<端>/<選定>/skeleton/` | 該 stack 的骨架（含 `PLACEHOLDERS.md`，只列該 stack 專屬的值） | 該 profile 的 `slot` |
| `TEMPLATES/stacks/<端>/<選定>/profile.md` | frontmatter：`title`、`summary`、`slot`、`prereqs`、`bdd_runner`、`test_command`；內文：Run（聚焦）、Smoke 等說明，以及 init 會讀的 `## Install`、`## Verify`、`## techstack 片段` | （只讀，不複製） |
| `TEMPLATES/techstack.template.md` | techstack 外殼範本（只供 Step 4 組合，不複製進專案） | （組合後）`specs/truth/techstack.md` |

端集合由 `TEMPLATES/stacks/` 下存在哪些 `<端>/` 目錄決定，不另立清單檔。**端的順序**＝端目錄名的字母序（例：`core` → `mobile` → `web`）；下文「依端的順序」都指這個。

# SOP

執行順序：Step 2.5 → 1 → 2 → 3 → 4 → 5 → 6 → 7（編號沿用，不重排；Step 1、2 都需要 Step 2.5 的選定結果）。

## Step 1 -- 檢查工具鏈

先決定要檢查的工具（需 Step 2.5 的選定結果，故本步與 Step 2.5 合看：先做 Step 2.5 的列舉與選擇，再回來檢查）。檢查範圍 = **所選各 stack 的 profile frontmatter `prereqs` 的聯集**（例：core=dotnet + web=nextjs 的聯集 = docker、dotnet>=10、node>=26、pnpm），不得寫死清單。依序執行，任何一項失敗就停止，不往下做，並告訴使用者缺什麼與如何補（指向專案根的 `PREREQUISITES.md`，或直接引用 `TEMPLATES/frame/PREREQUISITES.md` 的對應列）。各工具的檢查方式：

- `docker`：`docker ps` 必須成功（後端 BDD 用 Testcontainers 啟動 PostgreSQL）。失敗 → 提示啟動 Docker。
- `dotnet>=N`：`dotnet --version`，主版號 >= N。
- `node>=N`：`node --version`，主版號 >= N。
- `pnpm`：`pnpm --version` 必須成功且主版號 >= 9（版本下限 9.0.0，同 `PREREQUISITES.md`）。失敗 → 提示 `npm i -g pnpm`（Node 25 起不再內建 corepack）；**不要自行安裝 pnpm 或其他全域工具**。

另確認目前目錄尚無 `apps/`、`packages/`、`services/`、所選 stack 的 `slot` 目錄與 `specs/truth/techstack.md`；已存在就停止並告知使用者，不覆寫任何既有檔案。

## Step 2 -- 問專案名稱

只問一題：專案名稱（例：`My Shop`）。由它衍生下列值，並先向使用者列出確認。**只列出用得到的**：某個 placeholder 出現在 `TEMPLATES/frame/PLACEHOLDERS.md` 或某個所選 stack 的 `skeleton/PLACEHOLDERS.md` 才列（例：core 不是 .NET 時不列 `{{PROJECT_NAMESPACE}}`）。

| Placeholder | 衍生規則 | 例 |
| --- | --- | --- |
| `{{PROJECT_TITLE}}` | 使用者輸入的原樣名稱 | `My Shop` |
| `{{PROJECT_DESCRIPTION}}` | `{{PROJECT_TITLE}}` + ` Platform` | `My Shop Platform` |
| `{{PROJECT_NAME}}` | kebab-case，僅小寫英數與 `-` | `my-shop` |
| `{{PROJECT_NAMESPACE}}` | PascalCase，合法 C# identifier（數字開頭就加 `App` 前綴） | `MyShop` |
| `{{PROJECT_DB_NAME}}` | snake_case + `_dev` | `my_shop_dev` |

名稱含非英數字元（例如純中文）而無法衍生 `{{PROJECT_NAME}}` 時，請使用者另給一個英文代號。

## Step 2.5 -- 選 stack

對 `TEMPLATES/stacks/` 下的每一端（`<端>/`）列出 `stacks/<端>/*`（stack id）：

- 該端有 **多於 1 個** stack → 用選擇題詢問使用者選哪一個，每個選項顯示該 profile 的 `title` 與 `summary`。**不標推薦**：專案要用哪個 core 由使用者自己決定（plugin 維護者 2026-12-12 定）。這是「選擇題附推薦選項」慣例的刻意例外，不要補上推薦。目前只有 `core` 有多個 stack；之後其他端也有多個 stack 時，是否推薦由 plugin 維護者另行決定。
- 該端 **恰好 1 個** → 自動選定，不問。
- 該端 **0 個** stack（`stacks/<端>/` 下沒有任何 `<id>/` 子目錄）→ 停止並回報 registry 異常（某端 0 個 stack＝registry 異常），不得靜默略過該端或繼續。
- **不提供「新增 stack」選項**；新增 stack 是維護期工作（`stack-onboard` skill），不在使用者 init 時做。

讀取每個選定 stack 的 `profile.md`（frontmatter 與內文）。回報：`已選 stack：<端>=<profile title>、…`（依端的順序列出實際選擇）。

## Step 3 -- 複製骨架、替換 placeholder

1. 依上表目的地複製（含 `.gitignore`、`.editorconfig`、`.claude/` 等隱藏檔，要用能複製隱藏檔的方式，例如 `cp -a <src>/. <dst>/`；Windows PowerShell 用 `Copy-Item -Path <src>\* -Destination <dst> -Recurse -Force`，隱藏檔需另確認已一併複製，如 `Get-ChildItem -Force <src> | Copy-Item -Destination <dst> -Recurse -Force`）：`TEMPLATES/frame/` → 根目錄；每個所選 stack 的 `skeleton/` → 該 profile frontmatter 的 `slot`。**不要**複製 `techstack.template.md`（它在 `TEMPLATES/` 根而非 `frame/` 內，只由 Step 4 讀取；專案內不得出現此檔）與 `profile.md`。複製後刪除目的地內的建置產物目錄 `bin/`、`obj/`、`node_modules/`、`dist/`、`generated/`（plugin 目錄若被 IDE 或工具動過，可能已產生這些目錄；它們不屬於模板，且可能內含未替換的 placeholder 字樣）。
2. READ 根目錄的 `PLACEHOLDERS.md`（來自 frame）與每個所選 stack 的 `<slot>/PLACEHOLDERS.md`，逐一解析所有 placeholder：
   - 使用者輸入類：用 Step 2 的值。
   - NuGet 版本：`dotnet package search <package> --exact-match --format json`，取最新穩定版（非 prerelease）；PLACEHOLDERS.md 標明主版號限制時（例：「主版號須為 10」），取該主版內的最新穩定版。
   - npm 版本：依 PLACEHOLDERS.md 的指令（`npm view <pkg>@<major> version`）；列出多個版本時取最高者。
   - 所有版本一律寫成精確版號，不加 `^`、`~`。某個版本解析不到時停止並回報，不自行猜版號。
3. 在所有複製過來的檔案中替換 placeholder（`{{PROJECT_TITLE}}`、`{{PROJECT_NAME}}`、`{{*_VERSION}}` 等）。`justfile` 內 `{{package}}` 之類的小寫變數是 just 語法，不是 placeholder，不得動。另外完成兩項依所選 stack 的組合：
   - **`PREREQUISITES.md` 過濾**：只留所選 stack `prereqs` 聯集用得到的工具。對應：`docker` → 「Docker」列與 `docker ps` 那行；`dotnet>=N` → 「.NET SDK」列與 `dotnet --version` 那行；`node>=N` → 「Node.js」列與 `node --version` 那行；`pnpm` → 「pnpm」列與 `pnpm --version` 那行。不在聯集內的工具，刪掉它在「必要工具」表的列與「驗證指令」裡的那行；Git 與選用工具 just 一律保留。
   - **`justfile` 的 `{{TEST_RECIPES}}`**：依端的順序，為每個所選 stack 產生一個 `test-<端>` recipe（指令＝該 profile 的 `test_command`），最後產生 `test-all`，依序跑所有端。recipe 本體縮排 4 個空白，recipe 之間空一行。例（core=dotnet、web=nextjs）：

     ```
     # Run BDD tests of the core end
     test-core:
         dotnet test services/core

     # Run BDD tests of the web end
     test-web:
         pnpm --filter web test:bdd

     # Run BDD tests of all ends
     test-all: test-core test-web
     ```
4. 根目錄與各 stack 的 `PLACEHOLDERS.md` 用完即刪（不留在產品專案）。
5. 驗證：在專案根目錄搜尋 `\{\{[A-Z_]+\}\}`，必須 0 筆；有殘留就補替換。

## Step 4 -- 組合 techstack.md

READ `TEMPLATES/techstack.template.md`，依下表填值後寫成 `specs/truth/techstack.md`。值取自各所選 profile 的 `## techstack 片段`，多個 profile 時依端的順序串接：

| Placeholder | 填法 |
| --- | --- |
| `{{PROJECT_TITLE}}` | Step 2 的值 |
| `{{BDD_ANSWER}}` | 各 profile `### 三個基礎問題` 中 `- BDD：` 之後的文字，以 `；` 串接 |
| `{{ENDS_ANSWER}}` | 各 `- 端：` 之後的文字，以 ` + ` 串接 |
| `{{FEATURE_OWNERSHIP}}` | 各 `- 驗收 feature：` 之後的文字，以 `，` 串接，結尾加 `。` |
| `{{END_SECTIONS}}` | 各 profile 片段中共用分類以外的 `###` 小節（該端專屬分類，例：`` ### 後端（`services/core`） ``），連同標題與整張表原樣貼上，小節之間空一行 |
| `{{DATA_ROWS}}` | 各 profile `### 資料` 小節的表格列，依序串接 |
| `{{TEST_ROWS}}` | 各 profile `### 測試與驗證` 小節的表格列，依序串接 |
| `{{TOOLCHAIN_ROWS}}` | 各 profile `### 共用與工具鏈` 小節的表格列，依序串接 |

共用分類＝`### 三個基礎問題`、`### 資料`、`### 測試與驗證`、`### 共用與工具鏈`。某個 `*_ROWS` 沒有任何列時，刪掉該 placeholder 所在的那一行；某張表因此只剩表頭時，連同其 `###` 標題整段刪除。寫完後確認 `specs/truth/techstack.md` 沒有 `\{\{[A-Z_]+\}\}`。

接著 READ 該檔，確認它已回答 aixbdd 三個基礎問題，且與所選 stack 的骨架一致（對照各 profile 的 `bdd_runner` 與 `slot`）：

- 各端 BDD techstack = 各選定 profile 的 `bdd_runner`。
- 測試策略 = E2E。
- 系統的端 = 所選各端。

內容不得與骨架不符；`init` 不增刪技術選型，之後的變更由 `technical-research` 負責。

## Step 5 -- 安裝依賴

在專案根目錄依序執行，任一失敗就停止並回報錯誤輸出：

1. `pnpm install`（frame 為 pnpm workspace，含所選的 Node 系 stack）
2. 契約生成（frame `packages/contracts`，由核心 OpenAPI 生成並編譯成 `dist`、供各 TS 端消費）：`pnpm --filter "@{{PROJECT_NAME}}/contracts" run generate`（= openapi-ts + `tsc` build，讀 `specs/truth/contracts/openapi.yaml`；須在任何 TS 端的 typecheck／smoke 之前完成）
3. 依端的順序，執行每個所選 profile `## Install` 的指令（寫「無」者跳過）。

## Step 6 -- 驗證（完成標準）

依端的順序，執行每個所選 profile `## Verify` 的指令，並以其通過條件判定；**全部都要通過，缺一不可**。

**0 個 scenario 一律算失敗**（例如 feature 沒被掛進來、測試被過濾掉）。失敗時依輸出修正骨架問題後重跑；修不好就停止並回報，不得宣稱完成。

## Step 7 -- 回報

全部通過後，向使用者簡短回報：專案名稱與衍生值、已選 stack、產出的目錄（各 stack 的 `slot`、`packages/shared`、`specs/truth/`）、各 Verify 的實際結果數字（scenario／測試通過數、lint 與 typecheck 結果），並提示下一步使用 `/specify` 描述第一個需求。

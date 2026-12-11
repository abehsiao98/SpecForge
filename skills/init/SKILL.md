---
name: init
description: 建立新產品專案的骨架。檢查工具鏈、詢問專案名稱，依 registry 選定各端 stack（v1：.NET 後端 + Next.js web），複製專案外殼 frame 與所選骨架，產出已回答三個基礎問題的 specs/truth/techstack.md，安裝依賴後以各 stack 的 smoke 驗證。專案開始時執行一次。
user-invocable: true
disable-model-invocation: true
---

# Init

`init` 是新專案的起點，只執行一次。技術棧由 registry（`TEMPLATES/stacks/<端>/<id>/`）驅動；某端只有一個 stack 時自動選定，不問技術選擇題。要問使用者的只有專案名稱，以及某端有多個 stack 時的選擇。新增 stack 屬維護期（`stack-onboard`），init 不提供。

骨架素材放在 `${CLAUDE_PLUGIN_ROOT}/skills/init/templates/`（以下簡稱 `TEMPLATES`）：

| 路徑 | 內容 | 目的地 |
| --- | --- | --- |
| `TEMPLATES/frame/` | 與 stack 無關的專案外殼：pnpm workspace 根檔、`packages/*`、`specs/truth/contracts/` 空殼、`.claude/constitution/README.md`、`justfile`、`PREREQUISITES.md` | 專案根目錄 |
| `TEMPLATES/stacks/<端>/<選定>/skeleton/` | 該 stack 的骨架（含 `PLACEHOLDERS.md`）；同目錄的 `profile.md` 以 frontmatter 宣告 `slot`、`prereqs`、`bdd_runner`，內文有 Run / Smoke | 該 profile 的 `slot` |
| `TEMPLATES/techstack.template.md` | techstack 範本（只供 Step 4 讀取填值，不複製進專案） | （填值後）`specs/truth/techstack.md` |

端集合由 `TEMPLATES/stacks/` 下存在哪些 `<端>/` 目錄決定，不另立清單檔。

# SOP

## Step 1 -- 檢查工具鏈

先決定要檢查的工具（需 Step 2.5 的選定結果，故本步與 Step 2.5 合看：先做 Step 2.5 的列舉與選擇，再回來檢查）。檢查範圍 = **所選各 stack 的 profile frontmatter `prereqs` 的聯集**（v1：dotnet + nextjs 的聯集 = docker、dotnet>=10、node>=26、pnpm），不得寫死清單。依序執行，任何一項失敗就停止，不往下做，並告訴使用者缺什麼與如何補（指向專案根的 `PREREQUISITES.md`，或直接引用 `TEMPLATES/frame/PREREQUISITES.md` 的對應列）。各工具的檢查方式：

- `docker`：`docker ps` 必須成功（後端 BDD 用 Testcontainers 啟動 PostgreSQL）。失敗 → 提示啟動 Docker。
- `dotnet>=N`：`dotnet --version`，主版號 >= N。
- `node>=N`：`node --version`，主版號 >= N。
- `pnpm`：`pnpm --version` 必須成功且主版號 >= 9（版本下限 9.0.0，同 `PREREQUISITES.md`）。失敗 → 提示 `npm i -g pnpm`（Node 25 起不再內建 corepack）；**不要自行安裝 pnpm 或其他全域工具**。

另確認目前目錄尚無 `apps/`、`packages/`、`services/`、所選 stack 的 `slot` 目錄與 `specs/truth/techstack.md`；已存在就停止並告知使用者，不覆寫任何既有檔案。

## Step 2 -- 問專案名稱

只問一題：專案名稱（例：`My Shop`）。由它衍生下列值，並先向使用者列出確認：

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

- 該端有 **多於 1 個** stack → 詢問使用者選哪一個（選擇題，列出各 profile 的 `title`）。
- 該端 **恰好 1 個** → 自動選定，不問。
- 該端 **0 個** stack（`stacks/<端>/` 下沒有任何 `<id>/` 子目錄）→ 停止並回報 registry 異常（某端 0 個 stack＝registry 異常），不得靜默略過該端或繼續。
- **不提供「新增 stack」選項**；新增 stack 是維護期工作（`stack-onboard` skill），不在使用者 init 時做。

讀取每個選定 stack 的 `profile.md`（frontmatter：`slot`、`prereqs`、`bdd_runner`；內文：Run、Smoke）。回報：`已選 stack：core=<profile title>、web=<profile title>`（依實際端集合；v1 兩端各只有一個，皆自動選定：core=`.NET 10 Minimal API (Reqnroll)`、web=`Next.js App Router (playwright-bdd)`）。

## Step 3 -- 複製骨架、替換 placeholder

1. 依上表目的地複製（含 `.gitignore`、`.editorconfig`、`.claude/` 等隱藏檔，要用能複製隱藏檔的方式，例如 `cp -a <src>/. <dst>/`；Windows PowerShell 用 `Copy-Item -Path <src>\* -Destination <dst> -Recurse -Force`，隱藏檔需另確認已一併複製，如 `Get-ChildItem -Force <src> | Copy-Item -Destination <dst> -Recurse -Force`）：`TEMPLATES/frame/` → 根目錄；每個所選 stack 的 `skeleton/` → 該 profile frontmatter 的 `slot`。**不要**複製 `techstack.template.md`（它在 `TEMPLATES/` 根而非 `frame/` 內，只由 Step 4 讀取；專案內不得出現此檔）。複製後刪除目的地內的建置產物目錄 `bin/`、`obj/`（plugin 目錄若被 IDE 開過，可能已自動 restore 出這些目錄；它們不屬於模板，且內含未替換的 placeholder 字樣）。
2. READ 每個所選 stack 的 `<slot>/PLACEHOLDERS.md`，逐一解析所有 placeholder：
   - 使用者輸入類：用 Step 2 的值。
   - NuGet 版本：`dotnet package search <package> --exact-match --format json`，取最新穩定版（非 prerelease）；PLACEHOLDERS.md 標明主版號限制時（例：「主版號須為 10」），取該主版內的最新穩定版。
   - npm 版本：依 PLACEHOLDERS.md 的指令（`npm view <pkg>@<major> version`）；列出多個版本時取最高者。
   - 所有版本一律寫成精確版號，不加 `^`、`~`。某個版本解析不到時停止並回報，不自行猜版號。
3. 在所有複製過來的檔案中替換 placeholder（`{{PROJECT_TITLE}}`、`{{PROJECT_NAME}}`、`{{*_VERSION}}` 等）。`justfile` 內 `{{package}}` 之類的小寫變數是 just 語法，不是 placeholder，不得動。
4. 各 stack 的 `PLACEHOLDERS.md` 用完即刪（不留在產品專案）。
5. 驗證：在專案根目錄搜尋 `\{\{[A-Z_]+\}\}`，必須 0 筆；有殘留就補替換。

## Step 4 -- 產生 techstack.md

READ `TEMPLATES/techstack.template.md`，把 `{{PROJECT_TITLE}}` 填成 Step 2 的值（v1 只填值，不依 stack 組裝片段），寫成 `specs/truth/techstack.md`。接著 READ 該檔，確認它已回答 aixbdd 三個基礎問題，且與所選 stack 的骨架一致（對照各 profile 的 `bdd_runner` 與 `slot`）：

- 各端 BDD techstack = 各選定 profile 的 `bdd_runner`（v1：core = Reqnroll；web = playwright-bdd）。
- 測試策略 = E2E。
- 系統的端 = 所選各端（v1：`core` + `web`）。

內容不得與骨架不符；`init` 不增刪技術選型，之後的變更由 `technical-research` 負責。

## Step 5 -- 安裝依賴

在專案根目錄依序執行，任一失敗就停止並回報錯誤輸出。依所選 stack 與 frame 決定（v1 聯集如下）：

1. `pnpm install`（frame 為 pnpm workspace，含所選的 node 系 stack）
2. 契約 client（frame `packages/contracts`，由核心 OpenAPI 生成並編譯成 `dist`、供 web／mobile 消費）：`pnpm --filter "@{{PROJECT_NAME}}/contracts" run generate`（= openapi-ts + `tsc` build，讀 `specs/truth/contracts/openapi.yaml`，須在 web typecheck／smoke 前完成）
3. node 系 stack（如 web/nextjs）：`pnpm --filter web exec playwright install chromium`
4. dotnet 系 stack（如 core/dotnet）：`dotnet restore <slot>`（v1：`dotnet restore services/core`）

## Step 6 -- Smoke（完成標準）

對每個所選 stack，執行其 profile「Run」章節的指令並檢查「Smoke」章節描述的 smoke，**全部都要通過，缺一不可**（v1 聯集 = 下列兩條）：

1. 後端（core/dotnet）：`dotnet test services/core`。輸出必須看得到 `Passed: N`（N >= 1）與 `Failed: 0`。
2. web（web/nextjs）：`pnpm --filter web exec bddgen && pnpm --filter web exec playwright test`。必須回報 `passed` 且數量 >= 1，沒有 failed。

**0 個 scenario 一律算失敗**（例如 feature 沒被掛進來、測試被過濾掉）。失敗時依輸出修正骨架問題後重跑；修不好就停止並回報，不得宣稱完成。

## Step 7 -- 回報

全部通過後，向使用者簡短回報：專案名稱與衍生值、已選 stack、產出的目錄（各 stack 的 `slot`、`packages/shared`、`specs/truth/`）、各 smoke 的實際結果數字，並提示下一步使用 `/specify` 描述第一個需求。

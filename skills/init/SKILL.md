---
name: init
description: 建立新產品專案的骨架。檢查工具鏈、詢問專案名稱，產出 pnpm monorepo（.NET 後端 services/core、Next.js web apps/web、packages/shared）與已回答三個基礎問題的 specs/truth/techstack.md，安裝依賴後以兩條 smoke 驗證。專案開始時執行一次。
user-invocable: true
---

# Init

`init` 是新專案的起點，只執行一次。技術棧固定（.NET + Reqnroll 後端、Next.js + playwright-bdd web、PostgreSQL、無驗證／授權、主鍵 UUID v7），不問任何技術選擇題；唯一要問使用者的只有專案名稱。

骨架素材放在 `${CLAUDE_PLUGIN_ROOT}/skills/init/templates/`（以下簡稱 `TEMPLATES`）：

| 路徑 | 內容 | 目的地 |
| --- | --- | --- |
| `TEMPLATES/monorepo/` | pnpm workspace 根檔、`packages/*`、`specs/truth/contracts/` 空殼、`.claude/constitution/README.md`、`justfile`、`PREREQUISITES.md` | 專案根目錄 |
| `TEMPLATES/dotnet-api/` | .NET 10 Minimal API 骨架（含 `DotnetApi.csproj`、`DotnetApi.sln`、Reqnroll smoke） | `services/core/` |
| `TEMPLATES/nextjs-web/` | Next.js 骨架（含 playwright-bdd 設定與 smoke、`serverFetch` / `clientFetch`） | `apps/web/` |
| `TEMPLATES/techstack.md` | techstack 初始內容 | `specs/truth/techstack.md` |

# SOP

## Step 1 -- 檢查工具鏈

依序執行下列檢查，任何一項失敗就停止，不往下做，並告訴使用者缺什麼與如何補（指向專案根的 `PREREQUISITES.md`，或直接引用 `TEMPLATES/monorepo/PREREQUISITES.md` 的對應列）：

1. `docker ps`：必須成功（後端 BDD 用 Testcontainers 啟動 PostgreSQL）。失敗 → 提示啟動 Docker。
2. `dotnet --version`：主版號 >= 10。
3. `node --version`：主版號 >= 24。
4. `pnpm --version`：必須成功且主版號 >= 9（版本下限 9.0.0，同 `PREREQUISITES.md`）。失敗 → 提示 `corepack enable pnpm` 或 `npm i -g pnpm`；**不要自行安裝 pnpm 或其他全域工具**。

另確認目前目錄尚無 `apps/`、`packages/`、`services/` 與 `specs/truth/techstack.md`；已存在就停止並告知使用者，不覆寫任何既有檔案。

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

## Step 3 -- 複製骨架、替換 placeholder

1. 依上表目的地複製（含 `.gitignore`、`.editorconfig`、`.claude/` 等隱藏檔，要用能複製隱藏檔的方式，例如 `cp -a <src>/. <dst>/`；Windows PowerShell 用 `Copy-Item -Path <src>\* -Destination <dst> -Recurse -Force`，隱藏檔需另確認已一併複製，如 `Get-ChildItem -Force <src> | Copy-Item -Destination <dst> -Recurse -Force`）：`monorepo` → 根目錄；`dotnet-api` → `services/core/`；`nextjs-web` → `apps/web/`；`techstack.md` → `specs/truth/techstack.md`。
2. READ `services/core/PLACEHOLDERS.md` 與 `apps/web/PLACEHOLDERS.md`，逐一解析所有 placeholder：
   - 使用者輸入類：用 Step 2 的值。
   - NuGet 版本：`dotnet package search <package> --exact-match --format json`，取最新穩定版（非 prerelease）。
   - npm 版本：依 PLACEHOLDERS.md 的指令（`npm view <pkg>@<major> version`）。
   - 所有版本一律寫成精確版號，不加 `^`、`~`。某個版本解析不到時停止並回報，不自行猜版號。
3. 在所有複製過來的檔案中替換 placeholder（`{{PROJECT_TITLE}}`、`{{PROJECT_NAME}}`、`{{*_VERSION}}` 等，包含 `specs/truth/techstack.md`）。`justfile` 內 `{{package}}` 之類的小寫變數是 just 語法，不是 placeholder，不得動。
4. 兩份 `PLACEHOLDERS.md` 用完即刪（不留在產品專案）。
5. 驗證：在專案根目錄搜尋 `\{\{[A-Z_]+\}\}`，必須 0 筆；有殘留就補替換。

## Step 4 -- 確認 techstack.md

READ `specs/truth/techstack.md`，確認它已回答 aixbdd 三個基礎問題，且與使用者本機的骨架一致：

- 後端 BDD techstack = Reqnroll；web BDD techstack = playwright-bdd。
- 測試策略 = E2E。
- 系統的端 = `core` + `web`。

內容不得被改成與骨架不符；`init` 不增刪技術選型，之後的變更由 `technical-research` 負責。

## Step 5 -- 安裝依賴

在專案根目錄依序執行，任一失敗就停止並回報錯誤輸出：

1. `pnpm install`
2. `pnpm --filter web exec playwright install chromium`
3. `dotnet restore services/core`

## Step 6 -- Smoke（完成標準）

兩條都要通過，缺一不可：

1. 後端：`dotnet test services/core`。輸出必須看得到 `Passed: N`（N >= 1）與 `Failed: 0`。
2. web：`pnpm --filter web exec bddgen && pnpm --filter web exec playwright test`。必須回報 `passed` 且數量 >= 1，沒有 failed。

**0 個 scenario 一律算失敗**（例如 feature 沒被掛進來、測試被過濾掉）。失敗時依輸出修正骨架問題後重跑；修不好就停止並回報，不得宣稱完成。

## Step 7 -- 回報

全部通過後，向使用者簡短回報：專案名稱與衍生值、產出的目錄（`services/core`、`apps/web`、`packages/shared`、`specs/truth/`）、兩條 smoke 的實際結果數字，並提示下一步使用 `/specify` 描述第一個需求。

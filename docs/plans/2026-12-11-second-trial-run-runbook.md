# 第 2 次試跑 Runbook（init → /specify → /build → 全綠）

> 對應 `docs/重構計畫.md` §9 步驟 4。這一輪要你**親自在一台 Docker 能動的機器**上跑，逐步照做、每關確認綠燈。
> 建立日期 2026-12-11；2026-12-12 更新（init 會問 core、開發機已有 Docker）。跑完請把結果帶回來（§9 步驟 5：修回計畫 → 你核准）。

## 0. 這次到底要驗什麼

本機（開發機）已驗到的：web 全 smoke 綠、core **整包 build 綠**（0W/0E）。**唯一沒驗到的是需要 Docker 或 AI 斜線指令的部分**，正是這一輪的重點：

1. **core `dotnet test` 執行期**（init Step 6 會跑）——Reqnroll Health smoke 靠 Testcontainers 起 PostgreSQL，**只有 Docker 活著才驗得到**。這是卡了好幾天的那個洞。（2026-12-12：開發機有了 Docker，hono-core 這塊已在 throwaway 實例跑過 `dotnet test services/core` → 4/4 通過；這輪由 init Step 6 在你的機器上再確認一次。）
2. **`/build` 第一次 live**——到目前為止 `/build` 從沒實跑過。這一輪要看它整條管線（technical-research → system-analysis → api/data → gherkin/dsl → tasks → implement → bdd → truth-delta）能不能一路到全綠。
3. **完整一輪的體感**——每一步有沒有用、從頭到全綠花多久、停下來問幾次且值不值得、產出的程式碼品質。

範圍：**.NET core + web**（《重構計畫》§9 步驟 4）。init 現在會問 core 用哪個（.NET／Hono），**這輪選 .NET**。

## 1. 前置（Docker 機器要有）

| 項目 | 檢查指令 | 下限 | 失敗時 |
| --- | --- | --- | --- |
| Docker **執行中** | `docker ps` 要成功 | — | 啟動 Docker Desktop／daemon |
| .NET SDK | `dotnet --version` | 主版 **>= 10** | 裝 .NET 10 SDK |
| Node | `node --version` | 主版 **>= 26** | 裝 Node 26 |
| pnpm | `pnpm --version` | 主版 **>= 9** | `npm i -g pnpm`（Node 25 起無 corepack） |
| 網路 | — | — | 要能連 nuget.org / registry.npmjs.org（解析版本＋抓套件） |

> 這幾項正是 init Step 1 會自己檢查的（= 所選 stack 的 `prereqs` 聯集）。先手動確認一遍，省得 init 跑到一半才停。

## 2. 步驟

> 建議把下面每個方框當 todo 項逐一打勾（§9 要求「以 todo list 跑完一輪」）。**全程由你回答所有提問與審核**。

### 步驟 0 — 準備乾淨 sandbox + 載入 plugin

1. 開一個**全新的空目錄**當 sandbox（init 會檢查目錄內沒有 `apps/`、`packages/`、`services/`、`specs/truth/techstack.md`，有就停）。`specforge-sandbox2` 已用過，換個新的，例：`specforge-sandbox3`。
2. 在該機器上取得 specforge repo（`git clone`／`git pull` 到最新 `main`，含這份 runbook 與所有 2026-12-11 的強化）。
3. 用**你先前跑 `/specforge:init` 時相同的方式載入 plugin**（MVP 作法是 `claude --plugin-dir <specforge repo 路徑>`，在 sandbox 目錄裡開 Claude Code）。確認 `/specforge:init`、`/specify`、`/build` 都在選單。

### 步驟 1 — `/specforge:init`

打 `/specforge:init`。它會：檢查工具鏈（§1 那幾項）→ 問你**專案名稱**（例 `My Shop`）並列出衍生值給你確認 → 選 stack（core 有兩個：.NET 10 Minimal API／Hono on Node 26，會問你，**選 .NET**；web 只有 Next.js，自動選定）→ 複製骨架、即時解析版本並替換 placeholder → `pnpm install` + `playwright install chromium` + `dotnet restore services/core` → 跑 smoke。

- **提問**：專案名稱（名稱含非英數時要你另給英文代號）與 core 選哪個（兩個選項只附說明、不標推薦；選 .NET）。
- 🟢 **綠燈閘（init Step 6，缺一不可）**：
  - core：`dotnet test services/core` → 看得到 **`Passed: N`（N>=1）且 `Failed: 0`**　← **這就是要驗的 Docker 執行期**
  - web：`bddgen && playwright test` → **`passed` 且數量 >= 1、無 failed**
- 🔴 紅燈：init 會回報錯誤輸出並停。把**完整輸出 + 在哪一步停**記下來（見 §4）。

### 步驟 2 — `/specify`（描述第一個需求）

打 `/specify` 並描述一個**需要後端儲存**的需求。建議範例：

> 「一個簡單的任務清單：使用者可以新增任務、列出所有任務、把任務標記為完成。」

**（選配，驗衝突檢查）** 想順便測 `/specify` 的衝突檢查，就在需求裡夾一句與 techstack 衝突的技術決定，例如：

> 「…資料存在前端 localStorage 就好。」

techstack 明明有後端 + 資料庫，`/specify` **應該先指出衝突、停下來問你**，而不是照單寫成 localStorage 方案。

- `/specify` 會產出 `spec.md`（只寫故事／規則／邊界／實體，**不寫 Given/When/Then**）＋驗收 Gherkin ＋ UI 雛形，最後**給你一次審查（只看差異）**。
- 🟢 **綠燈**：恰好**一則**審查訊息；spec 不含驗收情境；衝突（若你有夾帶）有被攔下來問。審完確認即可。

### 步驟 3 — `/build`（第一次 live，重點關卡）

審過 `/specify` 後，打 `/build`。它會一路跑到全綠。過程中若遇到問題，它應照三級處理：① 一般技術缺口不停不問、選最小可逆方案；② Gherkin/DSL 矛盾交回上游修、不動你審過的驗收 Gherkin；③ 需要改驗收 Gherkin 時**停下來問你**、改完給你看差異確認才續跑。

- 🟢 **全綠閘**（跑完後用 §3 的指令獨立複驗一次）：`tasks.md` 全部打勾，且 web lint / typecheck / BDD 與 core `dotnet test` 全綠。
- 🔴 這是從沒 live 過的指令，**最可能出狀況**。任何紅燈或怪行為，完整記錄下來（§4）。

### 步驟 4 —（選配）修訂與開新一輪

2026-12-10 已單獨驗過，但想在完整流程再確認可做：

- **修訂同一輪**：`/build` 還沒跑完前再打 `/specify` → 應進**修訂模式**（改 001、不開 002），同步更新 Gherkin/UI，給你看差異。
- **開新一輪**：`/build` 已完成後再打 `/specify` → 應**開 002**，truth-delta 標 ADD/MODIFY/DELETE，`/build` 只做有變動的部分、既有測試維持全綠。

## 3. 全綠檢查指令（隨時可獨立複驗）

在專案根目錄跑這四條；init 之後、`/build` 之後都可以用來自己確認，不用等 AI 說綠：

```bash
pnpm --filter web lint        # eslint（架構糾察）+ biome（排版）
pnpm --filter web typecheck   # tsc --noEmit
pnpm --filter web exec bddgen && pnpm --filter web exec playwright test   # web BDD，需 chromium
dotnet test services/core     # 隱含 build(TreatWarningsAsErrors) + Reqnroll + ArchUnit，需 Docker
```

通過標準：web BDD `passed >= 1` 無 failed；core `Passed: N (N>=1)` `Failed: 0`。**0 個 scenario 一律算失敗。**

## 4. 出問題怎麼辦

不要在那台機器上硬修骨架。請**保留現場**並帶回來：

1. 記下**在哪一步（init / specify / build / 哪條檢查指令）**出錯。
2. 貼**完整終端輸出**（錯誤訊息、stack trace、failed scenario 名稱）。
3. 有改到的檔案就 `git status` / `git diff` 一起貼。

帶回來後我在本機 repo 對著診斷、修骨架、你再重跑。（開發機現在也有 Docker，core 執行期的紅燈可以在本機重現；你的完整輸出仍是診斷的起點。）

## 5. 跑完之後（§9 步驟 5）

把這些記錄帶回來：**每步有沒有用、一輪從頭到全綠花多久、停下來問幾次且值不值得、程式碼品質**，加上任何紅燈／驚訝。我把結果修回 `docs/重構計畫.md` 與 MVP 計畫 → **你核准**。（後續 brick 已依使用者 2026-12-11「1再來2」提前進行，順序與現況見《重構計畫》§10。）

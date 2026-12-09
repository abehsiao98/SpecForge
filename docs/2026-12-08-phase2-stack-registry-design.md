# Phase 2 · Brick 1：stack registry + init 選 stack + onboarding 骨架（設計）

- 日期：2026-12-08
- 狀態：**已核可並已實作**（計畫 `docs/plans/2026-12-08-phase2-registry-brick.md`，在 `main`）；live smoke 驗收見 `docs/plans/2026-12-08-phase2-registry-acceptance.md`。
- 母設計：`docs/2026-12-08-multi-stack-design.md`（整體架構 + 決定 A–H + 機制 §102–109 已核可）
- 本文件範圍：Phase 2 的**第一塊**——把現有「寫死單一 stack」的 init 改成由 registry 驅動、每端選 stack，並立起 onboarding 的閘門骨架。**不**在本塊加入新 stack（Hono/Expo）、**不**插 BFF、**不**抽 `packages/contracts`——那些是後續 brick。

## 意圖與為什麼

母設計要把技術堆疊變成「可擴充、可由 AI 動態納管的 registry」。Phase 1 已把命名／佈局正規化（`core`/`web`、`services/core`、`packages/shared`）。這塊是其餘所有 Phase 2 功能的**地基**：先把既有 .NET + Next.js 變成 registry 的頭兩筆、讓 init 能「每端選一個 stack」、並把 onboarding 的閘門（生成→smoke→停下給人審→凍結）骨架立好，讓之後的 Hono/Expo 有插座可接。

**低風險定位**：本塊只是用 registry **重新表達已經會動的東西**——選項仍只有 `core=.NET`、`web=Next.js` 各一個時，init 跑出的專案要與現在**等價**——佈局相同、兩條 smoke 一樣綠、`techstack.md` 語意相同（techstack 改為組裝/填值、容許排版差異，不要求逐位元組相同）。

## 目標

- 現有三份 stack 相關模板（`monorepo`/`dotnet-api`/`nextjs-web`）重整為「stack 無關的框 `frame/`」+「每端可選的 stack 骨架 `stacks/<端>/<stack>/`」。
- 每個 stack 附一份**薄 profile**（runner、聚焦 run 指令、DB/容器策略、DSL→step 綁法、smoke 定義、feature 接線與地雷、貢獻給 techstack 的片段）。
- init 新增「每端選 stack」：掃 `stacks/<端>/*`；>1 個才問，剛好 1 個自動選並回報；「新增」接到 onboarding。
- `techstack.md` 改為由所選 stack 的 profile 片段**組裝**（不再複製單一寫死檔）。
- 新增內部 skill `stack-onboard`（`user-invocable: false`），立起 onboarding 閘門流程骨架。
- 既有 .NET + Next.js 以 `git mv` 搬入 registry（保 git 歷史），成為頭兩筆。

> **v1 範圍**：為保「與現狀等價」，frame 暫原樣保留跨-stack recipe（justfile/prereq 等），techstack 先用「框範本＋依所選填值」而非真正片段組裝；真正抽框與片段組裝待某端有 >1 stack（Hono brick）才做。細節見文末〈builder-check 回饋〉#1/#2。

## 非目標 / 反目標

- **不**加新 stack（Hono core、Expo mobile 是 brick 3/4，透過 `stack-onboard` 納管）。
- **不**插 BFF、**不**抽 `packages/contracts`（後續 brick）。
- **不**改對外指令（仍只有 init/specify/build）。
- **不**改變使用者可見的產出佈局（決定 G：框不隨 stack 變）——本塊是內部管線重整，init 產出不變。
- **不**把版本/語法寫進 profile（版本仍 init 時解析；語法交 Context7）。
- **不**為「只有一個選項」硬做互動式選單（YAGNI；機制支援，真正多選在 Hono brick 才被觸發）。

## 約束

- 繼承母設計約束：Claude-only、內部 skill `user-invocable:false`、smoke 硬門檻 scenario≥1、檔名/目錄 ASCII、規格層 tech-agnostic。
- 兩個靜態 gate 續綠：`node --test scripts/check-skills.test.ts`、`node --test skills/gherkin-and-dsl/scripts/audit.test.ts`；新增的 `stack-onboard` 必須通過 check-skills 的結構檢查。
- 搬遷一律 `git mv`，保留歷史；絕不 `git add -A`（`ref/` 永不進版控）。
- **等價驗證（非逐位元組）**：重整後、尚無新 stack 時，init 產出與現狀等價——佈局相同、兩條 smoke 一樣綠、`techstack.md` 語意相同；因 techstack 改為組裝/填值且檔案以 `git mv` 搬移，不要求逐檔逐位元組相同。

## 方案（考慮過的）

1. **目錄即 registry（選定）** — `frame/` + `stacks/<端>/<stack>/{profile.md, skeleton/}`；init 掃目錄即得可選集。目錄即單一真相、最輕、無清單 drift。
2. **中央清單 registry** — 多一份手維護 `registry.yaml` 當索引。多了單一總覽，但清單會與目錄 drift，較重；掃目錄本就夠。**否決**。
3. **只在 init 內加選擇** — 不抽 profile/skill，選擇與 profile 資訊都塞進 init。現在最省，但沒造出可重用的 registry/profile，之後 Hono/Expo/onboarding 無插座可接，違背 Phase 2 的點。**否決**。

使用者已選**方案 1**。

## 定案的做法（以下除標「待實作者」外，皆為設計者的 call）

### 1. 目錄結構

```
skills/init/templates/
  frame/                      # stack 無關的框（＝現 monorepo/ 內容）
    package.json, pnpm-workspace.yaml, .gitignore, justfile, PREREQUISITES.md
    .claude/constitution/README.md
    packages/{shared,eslint-config,tsconfig}/
    specs/truth/contracts/    # openapi 空殼（techstack.md 不在此，改由 init 組裝）
  stacks/
    core/
      dotnet/
        profile.md            # 薄 profile（schema 見下）
        skeleton/             # ＝現 dotnet-api/ 內容 → 複製到 services/core/
    web/
      nextjs/
        profile.md
        skeleton/             # ＝現 nextjs-web/ 內容 → 複製到 apps/web/
```

- `skeleton/` 是「原樣複製進槽」的內容；`profile.md` 是「怎麼用」的 metadata。兩者分離。
- 槽對應：`core`→`services/core/`、`web`→`apps/web/`（寫在各 profile 的 `slot`）。
- 「端集合」v1 = `core`（必有）+ `web`。`mobile` 槽在 Expo onboard（brick 4）前不存在。端集合如何宣告（frame 內一個清單檔 vs 由 `stacks/*` 推得）＝**待實作者**；傾向由 `stacks/<端>/` 的存在推得，不另立檔。

### 2. profile.md schema（v1；精確欄名待實作者微調）

markdown + YAML frontmatter：

```
---
end: core                      # core | web | mobile
id: dotnet                     # stack 代號（該端內唯一）
title: ".NET 10 Minimal API (Reqnroll)"
slot: services/core            # 複製目的地（frame 內相對路徑）
bdd_runner: Reqnroll
prereqs: [docker, dotnet>=10]  # init 取所選 stack 的 prereqs 聯集來檢查
---
## Run（聚焦）        dotnet test services/core → Passed:N(N≥1) Failed:0
## DB / 容器          Testcontainers PostgreSQL；啟停與連線注入
## DSL → step 綁法     （該 runner 怎麼把 Gherkin 接到 step）
## Smoke（scenario≥1）Tests/Smoke/Health.feature …
## Feature 接線與地雷  csproj glob `../../specs/truth/features/core/**/*.feature` …
## 版本 placeholder    見 skeleton/PLACEHOLDERS.md（init 解析）
## techstack 片段      <本 stack 貢獻給 specs/truth/techstack.md 的行>
```

### 3. techstack.md 組裝（取代寫死單檔）

init 不再複製單一 `techstack.md`，改**組裝**：frame 級表頭（專案名、測試策略＝E2E、端清單）+ 逐一串接所選 stack profile 的「techstack 片段」。產出與現有 `techstack.md` 等價（core=Reqnroll、web=playwright-bdd、ends=core+web）。

### 4. init 流程改動

- **Step 1 工具鏈**：改為跑「所選 stack 的 `prereqs` 聯集」。v1（dotnet+nextjs）的聯集＝現行檢查（docker/dotnet/node/pnpm），行為不變。
- **Step 2 專案名**：不變。
- **新 Step 2.5 選 stack**：對端集合中每一端，列 `stacks/<端>/*`；>1 個才問使用者，剛好 1 個自動選並回報（v1 皆自動：core=.NET、web=Next.js）。**終端 init 不提供「新增 stack」**——依母設計 §6，新 stack 一律在 plugin 維護期（本 repo）經 `stack-onboard` 產生並 commit，終端只從既有 registry 挑、不做 runtime 擴充。
- **Step 3 複製**：`frame/`→根；每個所選 stack 的 `skeleton/`→其 `slot`。placeholder 解析/替換/刪 PLACEHOLDERS.md 不變。
- **Step 4 techstack**：改為「組裝」（見上），再確認與所選骨架一致。
- **Step 5–7 安裝/smoke/回報**：依所選 profile 的 run+smoke 定義（v1 聯集＝現行兩條 smoke）。

### 5. `stack-onboard` skill（骨架）

- 新 `skills/stack-onboard/SKILL.md`，`user-invocable: false`；**plugin 維護期**在本 repo 新增 stack 時用（由維護者觸發；之後也可由 `technical-research` 在規劃中發現新端時重用）。**不由終端使用者的 init 呼叫**。
- 載明 onboarding **閘門契約**（母設計 §106）：生成 profile + skeleton → 跑 smoke → **scenario≥1** → **停下，把生成的 harness/骨架 + smoke 結果交使用者審** → 核可後才 commit 進 **plugin repo** 的 `stacks/<端>/<id>/`、之後 init 才選得到 → 無可行 BDD 執行方式則停下明講，不硬湊假 harness。
- 本塊範圍：把這套**流程與閘門**寫成可重用骨架；「針對某個具體 stack 怎麼生 skeleton」的細節隨該 stack 在 brick 3/4 帶入。不在本塊真的生成任何新 stack。

### 6. 既有兩 stack 搬遷（git mv，保歷史）

- `skills/init/templates/monorepo/*` → `skills/init/templates/frame/`
- `skills/init/templates/dotnet-api/*` → `skills/init/templates/stacks/core/dotnet/skeleton/`
- `skills/init/templates/nextjs-web/*` → `skills/init/templates/stacks/web/nextjs/skeleton/`
- `techstack.md`：拆解——frame 級表頭由 init 組裝；stack 專屬行移進各 profile 的「techstack 片段」。
- 連帶更新：`init/SKILL.md`（模板表 + 各 Step 路徑）、任何引用舊模板路徑的 tech-specs。

## 驗證（本塊的驗收）

- **靜態**：check-skills（含新 `stack-onboard`）全綠；audit 續 3/3。重整後對整個框架再跑一次零殘留 sweep（無殘留舊模板路徑 `templates/monorepo|dotnet-api|nextjs-web`）。
- **行為等價（使用者手動 live smoke，比照 Phase 1 acceptance）**：在空目錄跑 init（core=.NET、web=Next.js 自動選），產出佈局與現狀相同、`techstack.md` 組裝正確、兩條 smoke 皆綠、scenario≥1。需 Docker + pnpm + .NET，由使用者執行。
- 另加一條純靜態檢查：以「假的第二個 core stack 目錄」驗證 init 的選單分支會真的問（不必真能跑），確保機制不是只對 1 選項寫死。**待實作者**決定要不要在 plan 放這條。

## 留給實作者（plan 階段）決定

- profile.md 的精確欄名與是否用 frontmatter。
- 端集合的宣告方式（推得 vs frame 內清單檔）。
- init「選 stack」的確切提問措辭與自動選的回報格式。
- `stack-onboard` 的 step 粒度與它和 init 的呼叫介面。
- 「假第二 stack」機制測試要不要納入、放哪。

## builder-check 回饋（回頭做這塊時先處理）

一位 fresh builder 讀過本設計後提出的待釐清點。#4/#5 由母設計 §6 直接定案（已回填本設計 §4 Step 2.5、§5）；其餘為我的技術 call（v1 範圍）：

1. **frame 仍含 stack 風味**（`justfile`/`PREREQUISITES`/`package.json`/`constitution` 帶 .NET/Docker/Next 字樣）：v1 原樣留在 frame；「依 stack 抽換 recipe」延到 Hono onboard。故「frame 完全 stack 無關」改述為「框 ＋ v1 的跨 stack recipe」。
2. **techstack.md 依類別（前端/後端/資料/測試）編排、非依 stack**，純串接片段無法重現類別表：v1 改為「frame 級範本 ＋ 依所選填值」，真正的「片段組裝」延到某端有 >1 stack；並移除範本內「技術棧固定為 .NET+Next.js」這類有 registry 後即不成立的句子。
3. **profile 結構（prose vs 可執行欄位）**：v1 的 install/smoke 指令仍寫在 init，profile = frontmatter（runner/slot/prereqs）＋ prose 文件；把指令抽進 profile 延到多 stack。
4. **onboarding 存到哪**：**已依母設計 §6 定案**——onboarding 是 plugin 維護期工作、在本 repo 產生新 stack 並 commit 進 `stacks/`；終端 init 不開放 runtime 擴充。本設計已據此修正（§4 Step 2.5、§5）。
5. **單一選項時「新增」入口看不到**：承 #4，**終端 init 不顯示「新增」**；onboarding 是獨立的維護期流程（`stack-onboard`），不經 init 選單。已解。
6. **tech-specs 與 profile 並存**：本塊只改 init；tech-spec（語法/慣例參考）與 profile（執行機制）暫並存、分工；需確認除 init 外本塊無人讀 profile。
7. **web 可否不選**：母設計 §2 允許 web/mobile 各可選；但 v1 為保「產出等價」**維持 core+web 都產出**，「可跳過 web」留待之後 brick。（我的 call，可覆蓋）

## 下一步（流程）

1. ✅ builder-check 讀本文件 → 把「只有你能定」的問題帶回給你（最多一輪）。
2. ✅ 你核可本設計。
3. ✅ 實作計畫（`docs/plans/2026-12-08-phase2-registry-brick.md`）已寫並執行完（直接在 `main`）；剩使用者 live smoke 驗收。

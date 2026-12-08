# 多 stack Phase 1：命名與佈局正規化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 SpecForge 既有框架的「端／佈局命名」正規化成目標架構的 `core`+`web` 形態，保持既有 .NET+Next 骨架可 init、既有 gate 全綠，為 Phase 2（registry／selection／onboarding + 新 stack）鋪路。

**Architecture:** 純機械式 rename／restructure。統一兩套既存且互相不一致的命名（端 `api`/`web` + feature 目錄 `backend`/`frontend`）成單一端名 `core`/`web`（`web` 不變）；後端 app 的 init 目的地由 `apps/api` 改為 `services/core`；共用 TS 套件 `packages/core` → `packages/shared`（連套件名）。**不**加新 stack、**不**加 BFF、**不**建 registry／onboarding 自動化、**不**加 mobile／Hono／`packages/contracts`（全部 Phase 2）。驗證＝既有 gate（check-skills、audit.test）+ 靜態 zero-stale grep + 使用者手動 live init smoke。

**Tech Stack:** Claude Code plugin（skills + templates）、.NET 10 骨架、Next.js 骨架、pnpm monorepo、TS 稽核腳本（Node `--test`）。

**Spec:** `docs/2026-12-08-multi-stack-design.md`

## Global Constraints

- 檔名／目錄一律 ASCII；內容可中文。
- 只做本計畫的 rename／restructure；**不**改既有骨架的技術選型與版本機制（版本 placeholder 於 init 解析，維持）。
- 既有兩個 gate 必須維持綠：skill 結構 gate（`scripts/check-skills.test.ts`，11 tests）、DSL 稽核 gate（`skills/gherkin-and-dsl/scripts/audit.test.ts`，3 tests）。各 task 用 repo 既定方式執行（若 `package.json`/`justfile` 有對應 script 就用它；否則 `node --test <file>`）。
- **不**碰 `ref/`（`ref/aixbdd`、`ref/port`、`ref/Abe`）——不 grep-replace、不列為改動對象。
- Token 正規化對照（全程一致）：
  - feature 介面／目錄：`backend` → `core`、`frontend` → `web`
  - 端名：`api` → `core`；`web` 不變
  - 後端 app init 目的地：`apps/api` → `services/core`
  - 共用套件：目錄 `packages/core` → `packages/shared`；套件名 `@{{PROJECT_NAME}}/core` → `@{{PROJECT_NAME}}/shared`
  - feature 目錄一律 `specs/truth/features/<end>/`（`core`/`web`）

## Review Focus

- **殘留舊 token 散落未被初掃命中的檔**（tech-specs、隱藏檔、註解、字串內）→ 每個 task 的驗證都要跑「`skills tech-specs scripts docs`（排除 `ref/`）全掃 zero-stale」，不只改初掃當下命中的行。
- **`packages/core` 以「套件名」被 import**（`@{{PROJECT_NAME}}/core/types` 等）→ 漏改 `package.json` 的 `name` 或任一 importer，pnpm 解析會失敗；task 要 grep 套件名的所有 importer 與 `tsconfig` path。
- **csproj `ReqnrollFeatureFiles` 相對路徑**：`apps/api`→`services/core` 深度相同（皆 root 下兩層），`../../` **不變**；路徑結尾 `features/backend`→`features/core`。誤改深度或結尾會讓 0 feature 被掛→假綠；驗證要確認指向 `../../specs/truth/features/core`。
- **audit 腳本吃 `--root`、已與端名無關**；其 test fixture 內部用 `backend` 只是 fixture 介面名，**不要**為正規化去動 fixture 或腳本邏輯而弄壞 3/3（本計畫不碰 audit 腳本與其 fixture）。
- **init Step 6 的 live smoke** 需 Docker+pnpm+.NET，自動環境跑不了 → 列為使用者手動驗收（比照 MVP Task 10），**不得**宣稱自動綠。

---

### Task 1: 共用套件 reshape——過線形狀走契約、純 util 改名保留

**背景：** `ProblemDetails` 目前同時定義於契約（`specs/truth/contracts/components/schemas/shared.yaml`，openapi.yaml 有引用）與手寫 TS（`packages/core/problem-details.ts`），是重複真相。本 task 把過線形狀收斂到契約、只保留無法契約化的純 TS util，並把 `packages/core` 改名 `packages/shared`。

**Files:**
- Delete: `skills/init/templates/monorepo/packages/core/problem-details.ts`（手寫 `ProblemDetails` type + `toProblemDetails` factory；factory 是 client 造 server 風格錯誤的 drift smell，一併移除）
- Modify: `skills/init/templates/nextjs-web/**`（原本 import 手寫 `ProblemDetails` 之處，改用 `@hey-api/openapi-ts` 由契約生成的型別；grep `ProblemDetails` 找齊所有來源）
- Move: `skills/init/templates/monorepo/packages/core/` → `.../packages/shared/`（保留 `result.ts`、`assert.ts`、`types.ts`、`package.json`）
- Modify: `packages/shared/package.json`（`name` `@{{PROJECT_NAME}}/core` → `@{{PROJECT_NAME}}/shared`；exports 移除 `./problem-details`，保留 `./types` `./assert` `./result`）
- Modify: 所有 importer（`@{{PROJECT_NAME}}/core/*` → `@{{PROJECT_NAME}}/shared/*`）與 `tsconfig` path alias（範圍 `skills/init/templates`，grep 找齊）
- Note: `pnpm-workspace.yaml` 的 `packages/*` 已涵蓋，不改。`openapi.yaml` 的 `components.schemas.ProblemDetails` 即使 `paths: {}` 仍會被 openapi-ts 生成。

**Interfaces:**
- Produces: `@{{PROJECT_NAME}}/shared`，exports `./types` `./assert` `./result`（純 TS util，無過線形狀）；`ProblemDetails` 一律來自契約 codegen。

- [ ] **Step 1: ProblemDetails 收斂到契約**。確認 `openapi-ts.config.ts` 由 `specs/truth/contracts/openapi.yaml` 生成 `ProblemDetails`；web 中用到之處改 import 契約生成型別；刪手寫 `problem-details.ts`（含 `toProblemDetails`）。
- [ ] **Step 2: 改名 + 清 exports**。`git mv` 目錄到 `packages/shared`；改 `package.json` 的 `name` 與 exports（去掉 problem-details）；grep `@{{PROJECT_NAME}}/core`、`packages/core`、`problem-details` import 全部改對。
- [ ] **Step 3: zero-stale 驗證**。`rg -n "packages/core|@\{\{PROJECT_NAME\}\}/core|core/problem-details" skills` → 預期 0 筆。
- [ ] **Step 4: 結構 gate**。跑 check-skills gate → 預期 11/11 綠。
- [ ] **Step 5: Commit**。`refactor(init): contract-align ProblemDetails, slim shared package core -> shared`

---

### Task 2: feature 介面命名 `backend`→`core`、`frontend`→`web`（方法層 skills + 範例 + 模板設定 + tech-specs）

**Files:**
- Modify: `skills/dsl-refine/SKILL.md`（description + 本文的 `features/backend/**`、`features/frontend/**`）
- Modify: `skills/gherkin-and-dsl/STANDARDS.md`（「`{介面}` 是 `backend`、`frontend` 等」→ `core`、`web` 等）
- Modify: `skills/gherkin-and-dsl/examples.md`（說明文與目錄樹 `backend`/`frontend` → `core`/`web`）
- Move+Modify: `skills/gherkin-and-dsl/examples/ecommerce/features/backend/` → `.../core/`、`.../frontend/` → `.../web/`（目錄與內文路徑一致）
- Modify: `skills/spec-by-example/rules/acceptance-gherkin-phrasing-and-structure.md`（「不拆 `frontend`/`backend`」→ 以新端名表述，語意不變：acceptance 階段不拆端）
- Modify: `skills/tasks/templates/tasks.md`、`skills/tasks/templates/tasks.example.md`（`Core Inputs` 的 `features/backend/**`、`features/frontend/**`；example 內 `backend/`、`frontend/` 範例路徑）
- Modify: `skills/tasks/rules/feature-constraints-traced-from-plan.md`（`frontend/工位終端` 等範例端名）
- Modify: `skills/truth-delta/rules/truth-change-classification-and-granularity.md`（line 37 範例路徑 `features/backend/...`）
- Modify: `skills/init/templates/dotnet-api/DotnetApi.csproj`（line 41：`features/backend` → `features/core`，`../../` 不變）
- Modify: `skills/init/templates/nextjs-web/playwright.config.ts`（line 5：`features/frontend` → `features/web`）
- Modify: `tech-specs/dotnet-api.md`（`features/backend` → `features/core`）、`tech-specs/nextjs-web.md`（`features/frontend` → `features/web`）

**Interfaces:**
- Produces: 全框架的 feature 介面根統一為端名 `core`/`web`；feature 路徑型 `specs/truth/features/<end>/{模組}/...`

- [ ] **Step 1: 改名 sweep**。依上表把 `backend`→`core`、`frontend`→`web`（限 feature 介面／路徑語境；中文「後端／前端」不動）。ecommerce 範例樹用 `git mv` 連目錄改。
- [ ] **Step 2: zero-stale 驗證**。`rg -n "features/backend|features/frontend|/backend/|/frontend/" skills tech-specs` → 預期 0 筆（確認無遺漏；中文詞不計）。
- [ ] **Step 3: DSL 稽核 gate**。跑 audit.test gate → 預期 3/3 綠（腳本與 fixture 未被本 task 觸及，用以確認範例樹改名後說明仍自洽）。
- [ ] **Step 4: 結構 gate**。跑 check-skills gate → 預期 11/11 綠。
- [ ] **Step 5: Commit**。`refactor(skills): canonicalize feature interface names backend/frontend -> core/web`

---

### Task 3: 骨架佈局與端名重寫（init 管線 + techstack + justfile）

**Files:**
- Modify: `skills/init/SKILL.md`
  - description（line 3）：`.NET 後端 apps/api、Next.js web apps/web、packages/core` → `services/core、apps/web、packages/shared`
  - Step 1 既存檢查：除 `apps/`、`packages/` 外，加檢查 `services/` 不存在
  - Step 3 複製目的地：`dotnet-api` → `services/core`（原 `apps/api`）；`nextjs-web` → `apps/web`（不變）
  - Step 4 端：`系統的端 = api + web` → `core + web`
  - Step 5：`dotnet restore apps/api` → `dotnet restore services/core`
  - Step 6：`dotnet test apps/api` → `dotnet test services/core`
  - Step 7 回報目錄：`apps/api`→`services/core`、`packages/core`→`packages/shared`
- Modify: `skills/init/templates/techstack.md`（全檔重寫到新命名）：端 `api`→`core`、`apps/api`→`services/core`、`apps/web` 不變、`features/backend`→`features/core`、`features/frontend`→`features/web`、`packages/core`→`packages/shared`；保持「init 仍為固定 `core=.NET` + `web=Next`、不問選擇題」；「本次不引入」段把 mobile／BFF／Hono／core 抽換標為「已設計、Phase 2 引入」而非永久排除
- Modify: `skills/init/templates/monorepo/justfile`（recipe `test-dotnet` → `test-core`；`dotnet test apps/api` → `dotnet test services/core`）
- Note: 不實體搬動 `TEMPLATES/dotnet-api/` 來源目錄（它是 stack 模板識別名，保留）；只改 init 的「目的地」為 `services/core`。csproj 的 `../../` 自 `services/core` 仍指 root，無需改深度。

**Interfaces:**
- Consumes: Task 1 的 `packages/shared`、Task 2 的 `features/core|web`
- Produces: init 產生的專案佈局為 `services/core`（.NET 核心）+ `apps/web`（Next）+ `packages/shared` + `specs/truth/features/{core,web}`；端名 `core` + `web`

- [ ] **Step 1: 改寫 init 管線與 techstack 與 justfile**。依上表逐檔修改。
- [ ] **Step 2: zero-stale 驗證**。`rg -n "apps/api|packages/core|features/backend|features/frontend" skills tech-specs` → 預期 0 筆；再人工檢視 `techstack.md`／`init/SKILL.md` 無端義 `api` 殘留（grep `系統.*端|後端.*api|「api」`）。
- [ ] **Step 3: placeholder 完整性**。`rg -n "\{\{[A-Z_]+\}\}" skills/init/templates` 的結果集合與改動前一致（未新增未知 placeholder、未破壞既有 `{{PROJECT_*}}`／`{{*_VERSION}}`）。
- [ ] **Step 4: 結構 gate**。跑 check-skills gate → 預期 11/11 綠。
- [ ] **Step 5: Commit**。`refactor(init): canonicalize scaffold layout apps/api -> services/core, end api -> core`

---

### Task 4: 全域一致性 sweep、gate 驗證、文件與手動驗收

**Files:**
- Modify: `docs/2026-12-08-multi-stack-design.md`（把「下一步」的 Phase 1 標為進行中／完成；補一行：Phase 1 的範圍澄清＝純命名／佈局正規化，registry／selection／onboarding 併入 Phase 2）
- Create: `docs/plans/2026-12-08-multi-stack-phase1-acceptance.md`（簡短：使用者手動 live init smoke 的步驟與通過判準）

**Interfaces:**
- Consumes: Task 1–3 的全部改動

- [ ] **Step 1: 全域 zero-stale 終掃**。`rg -n "apps/api|packages/core|@\{\{PROJECT_NAME\}\}/core|features/backend|features/frontend" skills tech-specs scripts docs` → 預期 0 筆（`ref/` 不在範圍）。有殘留就回到對應 task 補。
- [ ] **Step 2: 兩道 gate 綠**。跑 check-skills gate（預期 11/11）與 audit.test gate（預期 3/3）。貼實際輸出數字。
- [ ] **Step 3: 寫手動驗收文件**。內容：在空目錄跑 `/specforge:init`，應產出 `services/core`、`apps/web`、`packages/shared`、`specs/truth/features/{core,web}`（init 建立空殼）；兩條 smoke（`dotnet test services/core` 有 `Passed: N(N≥1) Failed:0`；`pnpm --filter web exec bddgen && playwright test` 有 `passed` 且 ≥1）皆綠；0 scenario 一律失敗。註明此步需 Docker+pnpm+.NET，由使用者執行。
- [ ] **Step 4: 更新設計文件 Phase 1 狀態**。
- [ ] **Step 5: Commit**。`chore(multi-stack): phase 1 consistency sweep, gates green, acceptance doc`

---

## Self-Review Notes

- **Spec coverage**：設計文件「關鍵決定 E（佈局泛化）」的 core+web 部分、「F（既有模板＝一個實例）」、分期「Phase 1＝泛化+既有兩 stack、不加新 stack／BFF」皆由 Task 1–3 覆蓋；mobile／Hono／BFF／registry／onboarding／`packages/contracts` 明確延後 Phase 2，不在本計畫。
- **範圍澄清（設計者 call）**：設計文件 Phase 1 原寫「併入 registry」。因 registry/selection 只在「每端 >1 候選」時才有意義，且與 onboarding 自動化強耦合，為降風險，Phase 1 只做命名／佈局正規化（保持 init 固定 stack），registry/selection/onboarding 一併移到 Phase 2。
- **一致性**：token 對照全程單一來源（Global Constraints）；`web` 端名不變以降 churn；csproj `../../` 深度不變已在 Review Focus 釘住。
- **比例**：本計畫為機械 refactor，步驟以「改名→zero-stale→gate 綠→commit」為主，無程式碼轉錄。
- **驗證真實性**：唯一能完整證明的是 live init smoke，但需真實 toolchain → 列為使用者手動驗收（Task 4 Step 3），不由自動流程宣稱。

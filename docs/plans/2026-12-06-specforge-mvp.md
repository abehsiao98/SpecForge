# specforge 最小可跑版本 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task（使用者已選定 2026-12-06：每個 task 由新 agent 實作、另一個 agent 審查）. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 `C:\specforge` 做出一個 Claude Code plugin，讓使用者在新專案用 `/specforge:init`、`/specify`、`/build` 跑完一輪 todo list（.NET 後端 + Next.js web），供第 2 次試跑使用。

**Architecture:** plugin 由三部分組成：
- **兩個對外 orchestrator skill**：`specify`、`build`，負責串接內部 skill。
- **內部 skill**：從 aixbdd 移植，設為 `user-invocable: false`，只做計畫要求的修改。
- **`init` skill**：附 .NET、web、monorepo 骨架與 tech-spec。

**Tech Stack:** Claude Code plugin 格式、Markdown skill、TypeScript（Node 26，`node --test`）、.NET 10 + Reqnroll + Testcontainers.PostgreSql、Next.js + playwright-bdd、Context7 MCP。

**Spec:** `docs/重構計畫.md`（已核准；§4–§9 為本計畫依據；§10 的未決事項都不擋本計畫）＋ `docs/skill-slim-design.md`（已核准 2026-12-07，列出每支 skill 的用處與瘦身原則；本計畫 Task 2A 及受影響 Task 依它執行）。

> **註（2026-12-08）：** 本計畫為當時記錄。佈局命名已由 multi-stack Phase 1 正規化（`apps/api`→`services/core`、`packages/core`→`packages/shared`、端 `api`→`core`、`features/backend|frontend`→`features/core|web`）。文內舊路徑未回改，實際以 `skills/` 現況與 `docs/2026-12-08-multi-stack-phase1.md` 為準。

**起點（git tag `aixbdd-baseline`）：**
- `skills/`：已決定保留的 15 支 aixbdd skill。目前內容與 aixbdd 原版逐字相同，只有中文檔名與目錄名已改成英文（檔內引用已同步）；`specify` 尚未改名。本計畫在原地修改它們：Task 2 先做機械改寫（此階段 `git diff -M aixbdd-baseline -- skills/` 應只見機械差異），Task 2A 再依 `docs/skill-slim-design.md` 瘦身（瘦身後差異會很大，改以 `check-skills.ts` 與 Task 10 sandbox 實跑驗證，不再用 baseline 逐字比對）。
- `ref/port/`：第一次移植試作，包含：
  - `skills/gherkin-and-dsl/scripts/`：TS 稽核腳本。
  - `skills/init/templates/`：init 骨架。
  - `tech-specs/`：tech-spec 底稿。
- `ref/clarify-over-specs-rules/`：要併入 `write-spec` 修訂模式的 2 份 rule。
- `ref/` 只是參考素材，不是 plugin 的一部分。Task 全部完成後再決定是否刪除。

## Global Constraints

- **plugin 位置：** `C:\specforge`（獨立 git repo），plugin 名稱 `specforge`。
- **內部 skill 的 frontmatter：** 拿掉 `disable-model-invocation: true`，改為 `user-invocable: false`。只有 `specify`、`build`、`init` 是 `user-invocable: true`。
- **路徑改寫只有兩種：**
  - `.agents/constitution/` → `.claude/constitution/`（在產品專案內）。
  - 跨 skill 檔案 → `${CLAUDE_PLUGIN_ROOT}/skills/<skill>/...`。
  - skill 自己目錄內的 `rules/`、`templates/` 相對路徑**不改**。
- **內部呼叫一律寫成**「以 Skill tool 呼叫 `specforge:<name>`」。aixbdd 原文的「呼叫 `/<name>`」在移植時統一改寫。
- **改名：** aixbdd 的 `specify` → `write-spec`，讓出 `specify` 給 orchestrator。
- **瘦身取代「逐字保留」：** 依 `docs/skill-slim-design.md`，每支 skill 只留用處與做法，砍範例填充、重複與死引用；SOP 與操作規則（做法）保留。
- **共用政策單一來源：** 通用 clarify/gap 政策只寫一份（放 `clarify` 或 `skills/_shared/clarify-and-gaps.md`），其餘 skill 引用，不各自重寫。
- **repo 位置：** plugin 現位於 `D:\SpecForge`（當初計畫寫 `C:\specforge`，已移動）。本文件中的絕對路徑 `C:\specforge\...` 一律指 repo root，等同 `D:\SpecForge\...`；新步驟改用相對 repo root 的路徑。
- **技術：** PostgreSQL、UUID v7（原生產生、不做 byte shuffling）、ProblemDetails（RFC 9457）、Testcontainers、不含登入。
- **tech-spec 只寫骨架與慣例**，不寫版本差異與語法地雷（交給 Context7）。例外是計畫 §7 明列的已知地雷：Reqnroll 的 `<ReqnrollFeatureFiles>`、聚焦執行的方式。
- **這一版不含 mobile、Node 後端**（計畫 §9 步驟 3）。`ref/port/` 裡的 `node-api` 骨架與 tech-spec 不取用。
- **命名：** skill 目錄、檔名、資料夾一律用英文（ASCII），不用中文；檔案內容可以是中文。
- **不帶入的 aixbdd 內容：** `clarify-over-specs` 不成為獨立 skill，只有 2 份 rule 併入 `write-spec`。`/skill-engineering` 引用不移植。

## Review Focus

1. **內部 skill 呼叫不到**：例如 `specforge:clarify` 名稱寫錯 → orchestrator 卡住。Task 2 的檢查腳本驗證每個被引用的 `specforge:<name>` 都存在。
2. **相對路徑 `rules/x.md` 在 plugin 內讀不到** → skill 靜默略過規則。Task 10 實際在 sandbox 打 `/specify`，確認它讀到了 `write-spec/rules/`。
3. **smoke test 跑出 0 個 scenario 卻回報成功**：Reqnroll 或 playwright-bdd 都有這種坑。Task 9 斷言 scenario 數 ≥ 1。
4. **修訂模式誤判**：已完成的一輪被當成未完成而被改寫 → 破壞歷史。Task 5 寫明判斷依據，Task 10 用兩種狀態各試一次。
5. **Testcontainers 在 Windows 上 Docker 沒開** → smoke 失敗但訊息難懂。Task 9 的 init 流程先檢查 `docker ps`，失敗時給明確提示。
6. **瘦身砍掉 skill 的操作規則**：例如 implement 的「紅燈先行／測試先對齊」被當填充刪掉 → 產品碼可能繞過測試就綠，砸掉品質保證。Task 2A 的原則是「做法（SOP 與操作規則）保留」；Task 10 在 sandbox 實跑一輪確認行為。
7. **共用檔引用斷掉**：skill 引用共用的 clarify 政策但路徑錯或檔不存在 → skill 靜默略過。`check-skills.ts` 驗證被引用的檔都存在。
8. **過度瘦身誤刪 MVP 仍需要的規則**：例如把 technical-research 三題必問整段刪掉，但需求與 `techstack.md` 衝突時仍需重問 → 衝突沒被擋。保留「init 已答、衝突才重問」的最小路徑，不是整段刪除。

---

### Task 1: 建立 plugin repo 與 manifest

**Files:**
- Create: `C:\specforge\.claude-plugin\plugin.json`
- Create: `C:\specforge\.mcp.json`
- Create: `C:\specforge\README.md`
- Create: `C:\specforge\.gitignore`

**Interfaces:**
- Produces：plugin 名稱 `specforge`；`${CLAUDE_PLUGIN_ROOT}` 指向 `C:\specforge`。

- [ ] **Step 1：** （repo 已建立，略過）。
- [ ] **Step 2：** `plugin.json` 寫入 `{"name":"specforge","description":"Claude-only BDD framework: /specify → /build","version":"0.1.0"}`。
- [ ] **Step 3：** `.mcp.json` 加入 Context7，使用官方 remote HTTP server（`"type": "http"`、`"url": "https://mcp.context7.com/mcp"`）。
- [ ] **Step 4：** README 寫三件事：安裝方式（`claude --plugin-dir C:\specforge`）、指令（`/specforge:init`、`/specify`、`/build`）、前置需求（.NET 10 SDK、Node 26、pnpm、Docker Desktop）。
- [ ] **Step 5：** 驗證：`claude plugin validate C:\specforge` 輸出 `Validation passed`。
- [ ] **Step 6：** Commit：`chore: plugin manifest and Context7 MCP`。

### Task 2: 移植 aixbdd 內部 skill + 結構檢查腳本

**Files:**
- Modify: `C:\specforge\skills\**`（15 支，原地修改）
- Rename: `skills/specify` → `skills/write-spec`
- Create: `C:\specforge\scripts\check-skills.ts`
- Test: `C:\specforge\scripts\check-skills.test.ts`

**Interfaces:**
- Produces：`check-skills.ts` 以 `node scripts/check-skills.ts` 執行，有錯時 exit 1。後續每個 task 都用它驗證。

- [ ] **Step 1：寫測試** `check-skills.test.ts`，用暫存目錄造假 skill，斷言下面每一種情況都會被抓到：
  - 內部 skill 缺 `user-invocable: false`。
  - 出現 `disable-model-invocation`。
  - 出現字串 `.agents/`。
  - 引用了不存在的 `specforge:<name>`。
  - frontmatter 的 `name` 與目錄名不一致。
  - `skills/` 下出現非 ASCII 的檔名或目錄名。
  - `skills/` 下以 `_` 開頭的目錄（`_shared/`…）不被當成缺 `SKILL.md` 的 skill，不報錯。
  - 引用了不存在的 `_shared/<file>.md`（例：skill 寫 `_shared/clarify-and-gaps.md` 但該檔不存在）。
  - 合法的 skill 樹 → 0 個錯誤。
- [ ] **Step 2：** 跑 `node --test scripts/`，預期 FAIL（腳本還不存在）。
- [ ] **Step 3：實作** `check-skills.ts`。
  - 對外 skill 白名單 = `specify`、`build`、`init`。
  - 掃描 `skills/*/SKILL.md` 的 frontmatter 與全文，照 Step 1 的條件回報錯誤；略過 `skills/` 下 `_` 開頭的目錄。
  - 收集全文中被引用的 `_shared/<file>.md`、`specforge:<name>`，逐一驗證目標存在。
- [ ] **Step 4：** 跑 `node --test scripts/`，預期 PASS。
- [ ] **Step 5：原地改寫 15 支 skill**（先 `git mv skills/specify skills/write-spec`），本 Task **只做機械式改寫**（內容瘦身留給 Task 2A／4），只做下面幾種改寫：
  - frontmatter 改為 `user-invocable: false`；`write-spec` 的 `name:` 改為 `write-spec`。
  - `.agents/constitution/` → `.claude/constitution/`。
  - 「呼叫 `/X`」→「以 Skill tool 呼叫 `specforge:X`」，`/specify` 對應 `specforge:write-spec`。
  - 刪除對 `/skill-engineering` 的引用。
- [ ] **Step 6：** 跑 `node scripts/check-skills.ts`，預期 0 錯誤。再跑 `git diff -M aixbdd-baseline -- skills/`，確認差異只落在 Step 5 列出的改寫。
- [ ] **Step 7：** Commit：`feat: port aixbdd internal skills (frontmatter/path/call rewrites only)`。

### Task 2A: 依用處瘦身 skill

依 `docs/skill-slim-design.md`：每支 skill 改寫成只有**用處**（§3 清單）與**做法**（SOP 與操作規則），砍掉成對 Good/Bad 範例填充、跨檔與跨 skill 重複、死引用（`/plan-with-class-diagram`、`/skill-engineering`）。操作規則（implement 紅綠紀律、dsl-refine 單一 Act、gherkin-and-dsl 每 step 唯一 DSL 等）屬於「做法」，保留。

**Files:**
- Modify（瘦身）: `skills/**`（15 支；`data-plan` 已精實不動；`write-spec`、`spec-by-example` 併入 Task 4）
- 通用 clarify/提問政策只寫一份（放 `clarify` 或 `skills/_shared/clarify-and-gaps.md`），其餘 skill 改引用

- [ ] **Step 1：** 通用 clarify/提問政策收斂成一份，其餘 skill 改引用、刪各自重複。
- [ ] **Step 2：** 逐支 skill 砍成對範例填充、合併拆過細的 rule、刪死引用、範本/範例砍到 one-shot；保留每支 skill 的 SOP 與操作規則。
- [ ] **Step 3：** 驗證：`node scripts/check-skills.ts` 0 錯誤（結構、引用都在）。
- [ ] **Step 4：** Commit：`refactor: slim internal skills to purpose + SOP`。

### Task 3: DSL 稽核腳本（TS）

**Files:**
- Create: `C:\specforge\skills\gherkin-and-dsl\scripts\audit_feature_dsl_topology.ts`（當時取自 `ref/port/skills/gherkin-and-dsl/scripts/`；`ref/` 已於 2026-12-09 刪除，本 Task 其餘對 `ref/port` 的引用同為當時紀錄，現以 repo 內檔案為準）
- Delete: `C:\specforge\skills\gherkin-and-dsl\scripts\audit_feature_dsl_topology.py`
- Modify: `C:\specforge\skills\gherkin-and-dsl\SKILL.md`（執行指令那一行）
- Test: `C:\specforge\skills\gherkin-and-dsl\scripts\audit.test.ts`、`fixtures\backend\**`

**Interfaces:**
- Produces：`node ${CLAUDE_PLUGIN_ROOT}/skills/gherkin-and-dsl/scripts/audit_feature_dsl_topology.ts --root <features-root>`。有 error 時 exit 1，warning 不影響 exit code。

- [ ] **Step 1：建 fixture。** 建立 `fixtures/backend/`，涵蓋以下情境（Step 2 的數量以 `ref/port` 的 TS 腳本對這份 fixture 的實際輸出為準，先跑一次確認再寫斷言）：根目錄直接放 feature、巢狀 feature、缺少 `dsl.md`、句型重複、無反引號的列、句型含 `\|`、0 筆匹配、2 筆匹配、根 DSL 只被單一模組使用。
- [ ] **Step 2：寫測試** `audit.test.ts`，斷言：
  - exit code 為 1。
  - 輸出含 `Errors (7)`、`Warnings (2)`。
  - 輸出含 `介面根禁止直接放置 feature：root.feature`。
  - 輸出含 `匹配到 2 個 DSL rows：\`回應狀態碼為 201\``。
  - 輸出含 `結果：FAILED`。
  - 另建一個乾淨的 fixture，斷言 exit 0、輸出 `結果：PASSED`。
- [ ] **Step 3：** 跑 `node --test skills/gherkin-and-dsl/scripts/`，預期 FAIL。
- [ ] **Step 4：** 從 `ref/port/skills/gherkin-and-dsl/scripts/` 複製 TS 腳本放入；刪除 `.py`；把 SKILL.md 的 `uv run …py` 改為上面 Produces 的指令。
- [ ] **Step 5：** 跑測試，預期 PASS。再跑 `node scripts/check-skills.ts`，預期 0 錯誤。
- [ ] **Step 6：** Commit：`feat: TS DSL audit script with fixtures`。

### Task 4: `write-spec` 與 `spec-by-example` 依計畫修改

**Files:**
- Modify: `skills/write-spec/SKILL.md`
- Modify: `skills/write-spec/templates/spec.template.md`、`spec.example.md`
- Modify: `skills/write-spec/rules/spec-completeness-and-consistency-check.md`、`fr-nfr-ownership-stories-and-global.md`
- Modify: `skills/write-spec/templates/requirements-checklist*.md`
- Create: `skills/write-spec/rules/techstack-conflict-check.md`
- Create: `skills/write-spec/rules/revise-mode-writeback-and-cleanup.md`（合併 `ref/clarify-over-specs-rules/` 的 `spec-writeback-and-contradiction-cleanup.md` 與 `target-spec-and-override-priority.md`）
- Modify: `skills/spec-by-example/rules/acceptance-gherkin-phrasing-and-structure.md`（Rule 2）

**Interfaces:**
- Consumes：`specs/truth/techstack.md`（由 init 寫入）。
- Produces：`write-spec` 有兩種模式：
  - `new`：建立 `specs/plans/NNN-<slug>/`。
  - `revise`：改寫指定的 plan package，並回報被改動的 section 清單，供 orchestrator 做差異摘要。

- [ ] **Step 1：瘦身 + 拿掉驗收情境。** `write-spec` 與 `spec-by-example` 在本 Task 一併依 `docs/skill-slim-design.md` 瘦身（與下列行為修改同一輪做完，避免同檔雙改；clarify 政策改引用共用來源）。拿掉驗收情境：從 spec 範本、範例、兩份 rule、checklist 移除「驗收情境」與 Given/When/Then 要求。自檢規則改成：每個故事要有故事敘述、Priority、優先級原因、獨立驗證方式、規則或 FR。
- [ ] **Step 2：衝突檢查 rule（MUST）。** 需求若指定了儲存方式、執行環境、框架或部署形態，且與 `specs/truth/techstack.md` 不一致，必須以 Skill tool 呼叫 `specforge:clarify` 問使用者，不得照單全收。
  - Good Example：需求寫「存 LocalStorage」，techstack 有 PostgreSQL 後端 → 問。
  - Bad Example：直接寫成 NFR「不依賴後端」。
- [ ] **Step 3：修訂模式 rule。**
  - 回寫範圍：目標 `spec.md` 與 checklist。
  - 清除被新答案推翻的舊敘述。
  - 新舊 plan 不混寫：只能修訂「最新一輪且 `/build` 未完成」的 plan。
- [ ] **Step 4：改 `write-spec/SKILL.md` 的 SOP。** Phase 1 讀 `techstack.md` 與衝突 rule；新增 `revise` 分支（讀修訂 rule，不建新目錄）。
- [ ] **Step 5：改 `spec-by-example` Rule 2。** 改為「每個 `Example` 盡量只驗一條 `Rule`，讓粗看的讀者一眼看出在驗什麼；同一 Rule 的正常與拒絕結果可放同一 Example」。Good/Bad Example 依此改寫。
- [ ] **Step 6：** 驗證：
  - `grep -rn "驗收情境" skills/write-spec` 無結果。
  - `node scripts/check-skills.ts` 0 錯誤。
- [ ] **Step 7：** Commit：`feat: write-spec conflict check + revise mode; one rule per acceptance example`。

### Task 5: `specify` orchestrator

**Files:**
- Create: `skills/specify/SKILL.md`

**Interfaces:**
- Consumes：`specforge:write-spec`（new／revise）、`specforge:clarify`、`specforge:spec-by-example`、`specforge:ui-plan`。
- Produces：對使用者的一次審查訊息，內容為摘要、驗收 Gherkin 路徑、雛形路徑；revise 模式另附差異清單。

- [ ] **Step 1：** frontmatter：`name: specify`、`user-invocable: true`，description 寫明「描述或修改需求」。
- [ ] **Step 2：模式判斷。** 有一個 `specs/plans/NNN-*` 屬於最新一輪，且其 `tasks.md` 不存在或尚有 `- [ ]` → `revise`；否則 → `new`。開頭向使用者明說本次是哪一種。使用者說「開新的一輪」時一律用 `new`（例如放棄未完成的一輪、改做別的需求）。
- [ ] **Step 3：SOP 順序：**
  1. `write-spec`（含 clarify 與衝突檢查）。
  2. `spec-by-example`。
  3. 需求涉及畫面時跑 `ui-plan`。
  4. 回頭檢查 spec、Gherkin、雛形三者一致。
  5. 輸出審查訊息。
- [ ] **Step 4：審查訊息格式。**
  - 摘要 ≤ 10 行：做什麼、不做什麼、會被拒絕的情況。
  - 列出驗收 feature 檔與每個 Rule 的標題。
  - 附雛形路徑。
  - revise 模式另列「改了哪些 Rule、Example」。
  - 摘要不寫入任何檔案。
- [ ] **Step 5：** 驗證：`node scripts/check-skills.ts` 0 錯誤（含被引用 skill 都存在）。
- [ ] **Step 6：** Commit：`feat: /specify orchestrator (new/revise, single review)`。

### Task 6: `build` orchestrator

**Files:**
- Create: `skills/build/SKILL.md`
- Modify: `skills/system-analysis/SKILL.md`

**Interfaces:**
- Consumes：`specforge:technical-research`、`specforge:system-analysis`（內含 `api-plan`、`data-plan`）、`specforge:dsl-refine`、`specforge:gherkin-and-dsl`、`specforge:tasks`、`specforge:implement`。
- Produces：全綠的產品碼與測試、勾完的 `tasks.md`。

- [ ] **Step 1：** frontmatter：`name: build`、`user-invocable: true`。
- [ ] **Step 2：SOP 順序：**
  1. technical-research。
  2. system-analysis。
  3. dsl-refine。
  4. 稽核腳本（失敗就回 dsl-refine 修，最多 3 輪，仍失敗就停下來回報）。
  5. tasks。
  6. implement 到全部打勾。
  7. 跑全部測試，回報 scenario 數與結果。
- [ ] **Step 3：續跑。** 每一步開始前檢查產出是否已存在且與 `truth-delta.md` 一致，已完成的跳過；`tasks.md` 有勾的不重做。
- [ ] **Step 4：中途問題分三級**（照計畫 §5.1，逐字寫入）。第 ③ 級的流程：
  1. 停下來問使用者。
  2. 呼叫 `write-spec` revise 與 `spec-by-example` 更新。
  3. 給差異、等使用者確認。
  4. 依 truth-delta 從受影響的步驟續跑。
- [ ] **Step 5：** `system-analysis` 的委派清單加一行：「`specs/plans/NNN-*/ui/` 已存在時不重跑 ui-plan」（此時 `system-analysis` 已於 Task 2A 瘦身，在瘦身後的檔上加）。
- [ ] **Step 6：** 驗證：`node scripts/check-skills.ts` 0 錯誤。
- [ ] **Step 7：** Commit：`feat: /build orchestrator with resume and tiered stop rules`。

### Task 7: `bdd` / `implement` 讀規範與 refactor 補強

> 此時 `bdd`、`implement` 已於 Task 2A 瘦身。本 Task 的新增內容不得把它們的操作規則改散或改成繞過測試。

**Files:**
- Modify: `skills/implement/SKILL.md`、`skills/implement/rules/tech-reference-loading-and-minimal-context.md`
- Modify: `skills/bdd/SKILL.md`、`skills/bdd/rules/refactor-under-green-protection.md`
- Modify: `skills/implement/rules/definition-of-done-verify-and-writeback.md`

**Interfaces:**
- Consumes：`specs/truth/techstack.md`、`${CLAUDE_PLUGIN_ROOT}/tech-specs/<stack>.md`、`.claude/constitution/`。

- [ ] **Step 1：規範讀取順序。** 寫 code 前依序讀：
  1. `techstack.md`。
  2. 對應的 `${CLAUDE_PLUGIN_ROOT}/tech-specs/{dotnet-api,nextjs-web,csharp,typescript,security}.md`（只讀本 task 碰到的端）。
  3. `.claude/constitution/`（存在時才讀，優先於 tech-spec）。
- [ ] **Step 2：補強 refactor rule。** 新增 Rule：產品碼也要對照 tech-spec 與 VSA／SOLID 整理，例如 slice 自包含、無 god object、無重複。附 Good/Bad Example。
- [ ] **Step 3：完成定義加上 OpenAPI 檢查。** 改到 `specs/truth/contracts/**` 的 task，要跑 `npx @redocly/cli lint specs/truth/contracts/openapi.yaml` 並通過。
- [ ] **Step 4：** 驗證：`node scripts/check-skills.ts` 0 錯誤。
- [ ] **Step 5：** Commit：`feat: tech-spec loading, product-code refactor rule, OpenAPI lint gate`。

### Task 8: tech-specs

**Files:**
- Create: `C:\specforge\tech-specs\{dotnet-api,nextjs-web,csharp,typescript,security}.md`（底稿取自 `ref/port/tech-specs/`）

- [ ] **Step 1：** 從 `ref/port/tech-specs/` 複製 5 份底稿。
- [ ] **Step 2：改技術選型。**
  - SQL Server → PostgreSQL（EF Core + Npgsql、`Testcontainers.PostgreSql`）。
  - 刪除 byte shuffling；UUID v7 改用 `Guid.CreateVersion7()`。
  - 刪除 JWT 與登入章節；`security.md` 只留 cookie 屬性、密鑰管理通則。
  - web 測試改用 playwright-bdd。
- [ ] **Step 3：刪除版本與語法地雷章節。** 只保留：
  - Reqnroll 必須用 `<ReqnrollFeatureFiles>`。
  - 聚焦執行：.NET 用 `FullyQualifiedName~.Features.<模組>.`、`FullyQualifiedName~.<Feature標題>Feature.`、`DisplayName~<名稱>`；web 用 playwright-bdd 的 grep。
  - 「語法以 Context7 查到的最新文件為準」。
- [ ] **Step 4：** 驗證：`grep -rniE "mssql|sql ?server|jwt|byte.?shuffl|prisma" tech-specs` 無結果。
- [ ] **Step 5：** Commit：`feat: tech-specs for dotnet-api and nextjs-web (PostgreSQL, no auth)`。

### Task 9: `init` skill 與骨架

**Files:**
- Create: `skills/init/SKILL.md`
- Create: `skills/init/templates/monorepo/**`、`dotnet-api/**`、`nextjs-web/**`、`techstack.md`（底稿取自 `ref/port/skills/init/templates/`；不取 `node-api`）

**Interfaces:**
- Produces：產品專案結構：
  - `apps/api`（.NET）、`apps/web`（Next.js）、`packages/core`。
  - `specs/truth/techstack.md`：已回答 aixbdd 三題必問——後端 Reqnroll、web playwright-bdd、策略 E2E、端 = api + web。
  - `specs/truth/contracts/openapi.yaml` 空殼。
  - `.claude/constitution/`（空目錄 + README）。

- [ ] **Step 1：改骨架。**
  - 刪除 `Infrastructure/Auth/**`、`UnauthorizedException`、login 頁、`middleware.ts`、`.storybook/**`、Argon2 套件。
  - 資料庫改 Npgsql + `Testcontainers.PostgreSql`。
  - csproj 改用 `<ReqnrollFeatureFiles>`。
  - web 改用 playwright-bdd，刪除 `cucumber.config.ts`、`e2e/support/**`。
  - 更新兩份 `PLACEHOLDERS.md`。
- [ ] **Step 2：寫 `init/SKILL.md`。** 流程：
  1. 檢查 `docker ps`、`dotnet --version`、`node --version`（≥26）、`pnpm --version`；失敗時給明確提示並停止。
  2. 問專案名稱。
  3. 複製骨架、替換 placeholder，版本用 `dotnet package search`、`npm view` 解析。
  4. 寫入 `techstack.md`。
  5. 安裝依賴。
  6. 跑 smoke。
- [ ] **Step 3：smoke 完成標準。**
  - 後端：`dotnet test apps/api` 的輸出要看得到 Passed ≥ 1、Failed 0。
  - web：`pnpm --filter web exec bddgen && pnpm --filter web exec playwright test` 回報 passed ≥ 1。
  - 0 個 scenario 一律算失敗。
- [ ] **Step 4：實際驗證。** 在一個暫存目錄（例如當時 session 的 scratchpad 下的 `init-check`）依 SKILL.md 手動跑一次 init，確認 Step 3 兩條都成立；跑完刪掉該目錄。
- [ ] **Step 5：** 驗證：`node scripts/check-skills.ts` 0 錯誤；`claude plugin validate C:\specforge` 通過。
- [ ] **Step 6：** Commit：`feat: init skill with .NET + Next.js templates (PostgreSQL, playwright-bdd)`。

### Task 10: plugin 載入與指令冒煙測試

- [ ] **Step 1（使用者）：** 建一個空的 `C:\specforge-sandbox`，在裡面執行 `claude --plugin-dir C:\specforge`。打 `/`，確認：
  - 看得到 `specforge:init`、`specify`、`build`。
  - 看不到 `write-spec`、`dsl-refine` 等內部 skill。
- [ ] **Step 2（使用者）：** 跑 `/specforge:init`，smoke 兩端都綠。
- [ ] **Step 3（使用者）：** 打 `/specify`，描述一個含「存 LocalStorage」的極小需求。確認：
  - 衝突檢查有問你。
  - 有讀到 `write-spec/rules/`（Review Focus 2）。
  - 最後只有一次審查訊息。
- [ ] **Step 4（使用者）：** 再打一次 `/specify` 改一個細節，確認進入 revise 模式，且只給差異。
- [ ] **Step 5：** 刪除 `C:\specforge-sandbox`。準備第 2 次試跑（計畫 §9 步驟 4，另寫試跑計畫）。

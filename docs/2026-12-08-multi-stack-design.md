# 多 stack 支援設計（SpecForge）

- 日期：2026-12-08
- 狀態：**已核可**（2026-12-08）。Phase 1、Phase 2 第一塊（registry）已實作並在 `main`；後續 brick 見文末〈下一步〉。
- 來源對話：brainstorming（superpowers:brainstorming）

## 意圖與為什麼

目前 SpecForge 把技術堆疊寫死（.NET 後端 + Next.js web）。使用者要的是「挑任何技術都能用」：因為需求討論後產出的規格（features + DSL + spec）與技術無關，AI 應能照**同一份規格**、用所選語言/框架實作。本設計把 stack 變成**可擴充、可由 AI 動態納管的 registry**，同時保住框架的輕量與「測試真的在驗」的保證。

關鍵認識：規格層確實 tech-agnostic，**業務邏輯**那半 AI 能照規格用任何語言生；但**「驗收怎麼在那個 stack 上跑起來、怎麼驗」**（測試 runner、DB/容器策略、DSL→step 接法、能讓 smoke 真綠的骨架）不是免費的。本設計把這段「不免費的部分」收斂成一份**薄 profile**，可被 AI 動態生成、驗證、納管。

使用者已決定：**維持「手寫 template」**（非每次靠 AI 現生）；AI 的角色是在 onboarding / 刷新時幫忙產出一份新 template，產出後一律凍結 + 驗過才用。

## 目標標的架構（本次定案的具體樣貌）

雙 BFF + 共用核心：

```
Web:    Next.js (React, UI)     ──► Next.js API routes（薄 BFF） ──┐
Mobile: Expo (React Native, UI) ──► Expo API routes（薄 BFF）   ──┼──► 核心服務 ──► DB (PostgreSQL)
Shared: 由核心 OpenAPI 生成的 typed client / 共用 TS utils ───────┘     （.NET Minimal API  或  Node Hono）
```

**端（ends）= 選 stack 與 BDD 的單位，共三個：**

| 端 | 內容 | 可選 stack |
|---|---|---|
| `core` | 全部領域邏輯 + DB 操作 + 權威契約 | **.NET Minimal API** 或 **Node Hono**（擇一） |
| `web` | Next.js（React）UI + 它自己的薄 API-route BFF | Next.js（目前唯一） |
| `mobile` | Expo（React Native）UI + 它自己的薄 API-route BFF | Expo（新） |

## 目標

- stack 可選、可擴充：`core` / `web` / `mobile` 各端獨立選。
- 新 stack 第一次使用時由 AI 生成一份可重用的**薄 profile（+骨架）**，經 smoke 驗證且經使用者審核後納入 registry。
- 既有 .NET + Next.js 無縫變成 registry 裡的 `core=.NET` 與 `web=Next.js` 兩筆。
- 對外仍只有 `init` / `specify` / `build` 三個指令。
- 維持輕量：每端只維護一份薄 profile + 骨架，語法交給 Context7。

## 非目標 / 反目標

- **不**自動在 stack 間搬移既有程式碼（換語言一律從 Gherkin + DSL **重生**）。
- **不**支援沒有可行 BDD 執行方式的 stack；遇到就**停下講清楚**，絕不硬湊假 harness / 假綠。
- **不**新增對外指令。
- **不**把 syntax/版本細節寫進 profile 或骨架（交給 Context7 / init 時解析）。
- **不**讓 BFF 承載任何領域邏輯或 DB 存取（見「關鍵決定 B」）。

## 約束

- Claude-only plugin；內部 skill `user-invocable: false`；只有 init/specify/build 對外。
- **smoke 硬門檻：scenario ≥ 1 才算數**（擋「0 個 scenario 卻報成功」）。
- 檔名 / 目錄一律 ASCII；內容可中文。
- 規格層（features / DSL / spec / 核心契約）維持 tech-agnostic / 單一權威。

## 關鍵設計決定

### A. 端 = core / web / mobile
選 stack 與 BDD 都以這三端為單位。`core` 是可抽換的後端 stack；`web`/`mobile` 各自把「UI + 薄 BFF」綁成一個前端 stack。

### B. BFF 紀律：薄，且零領域邏輯（make-or-break）
BFF 只做**轉接**：依客戶端調整回應形狀、驗證/session（web cookie vs mobile token）、彙整對核心的呼叫。**不得**含任何領域規則、**不得**直接碰 DB。理由：邏輯一旦漏進 BFF，業務規則就散在三處（web-BFF / mobile-BFF / core）→ 分歧、三重測試、drift。核心是領域唯一真相。

### C. 單一權威契約 = 核心的領域 API
既有 `specs/truth/contracts/openapi.yaml` 升格為**核心契約**。兩個 BFF 都**消費**它（由它生成 typed client，web 已在用 openapi-ts）。BFF 若要重塑回應，是薄的 typed adapter，**不是**第二份真相。

### D. BDD 拓撲 = 3 個 BDD 端（不是 5 個）
- `core` E2E：Gherkin 驗收打核心服務 + 真 DB（Testcontainers）。.NET = Reqnroll+Testcontainers+WebApplicationFactory（已有）；Hono = Node 側 BDD runner + Testcontainers-node（新，onboarding 時決定工具）。
- `web` E2E：playwright-bdd 打 Next.js（UI 穿過它的 BFF）（已有）。
- `mobile` E2E：Expo/RN 的 BDD runner（Maestro / Detox / 其他，onboarding 時由 technical-research 決定驗收工具）（新）。
- **薄 BFF 不自成一個 BDD 端**——由 UI-E2E（會穿過 BFF）+ core-E2E 夾擊覆蓋。維持矩陣 = 3。
- **Gherkin / DSL（方法層範本）全端共用**；只有 step binding + runner 隨端（隨 profile）而異。這是槓桿所在。

### E. monorepo 泛化 + polyglot（回答「monorepo 要不要重構」）
要，但是**結構泛化**，不是品質重寫。提議版型（實作者可微調）：

```
apps/web/        Next.js UI + app/api 薄 BFF
apps/mobile/     Expo UI + api routes 薄 BFF
services/core/   核心：.NET Minimal API 或 Node Hono（全部領域 + DB）
packages/        共用 TS：contracts(由核心 OpenAPI 生成的 client)、core utils
specs/truth/     contracts/openapi.yaml（核心權威契約）、features/...（共用 Gherkin，分端）
```

**polyglot 要點（決定 monorepo 複雜度的關鍵）：**
- `core = Hono` → 全 JS/TS → 乾淨的單語言 pnpm monorepo，`packages/*` 連核心都能共用。
- `core = .NET` → polyglot：pnpm workspace 收 web/mobile/BFF/共用 TS；.NET 核心以 sibling 的 .NET solution 存在，**橋接只靠「由核心 OpenAPI 生成的 typed client」**。monorepo 殼必須容忍「一個非 JS 服務在旁邊」。

→ 既有 `monorepo/` 殼內建了 JS/TS 假設，在 polyglot 情境要照上面泛化。**此重構 downstream 於本架構核可**，核可前不動。

### F. 既有模板 = 本架構的一個實例
現有 dotnet + nextjs 模板不丟：它就是「`core=.NET` + `web=Next.js`、無 mobile、BFF-less」這個組態。泛化時把它併入 registry，不是重寫。程式碼品質本身沒問題（本 session 已 review + 修過 I1/I2/M-a），要動的是**結構**。

### G. 穩定框架 vs stack 內部（folder 架構原則）
外層框架（`services/core`、`apps/web`、`apps/mobile`、`packages/*`、`specs/truth/`）**不隨技術選擇改變**。隨 stack 變的只有三樣：①填哪些端槽（web/mobile 各可選）②每個槽**內部**結構（＝該 stack 的 skeleton，scaffold 後由專案擁有）③少數設定（原例「`core=Hono` 時 `pnpm-workspace` 多收 `services/*`」；2026-12-12 hono-core 設計改為**一律收** `services/*`：core=.NET 時 `services/core` 沒有 `package.json`，pnpm 自動略過）。原則：**框架擁有「框」，stack 擁有「框裡的內容」**。

### H. 共用碼 vs 契約（止於語言邊界）
- **過線的資料形狀**（ProblemDetails、DTO、enum）→ 單一來源是**契約**，兩邊 codegen（TS=openapi-ts、.NET=NSwag）。不手寫、不跨語言共用碼。現有手寫 `packages/core/problem-details.ts` 與契約重複，Phase 1 移除。
- **純程式碼慣例**（`Result`、`assertDefined`、`ValueOf`）→ 契約表達不了；當成**該 stack skeleton 的 project-owned starter**（scaffold 進去、可改可刪）。每個 stack 的 skeleton 就是那語言的範例：TS 附 Result/assert；C# 用自己的慣例（例外 + ProblemDetails），不鏡像 Result。
- 守則：**契約衍生的 DTO 不得放進 `packages/shared`**；`packages/shared` 只放跨 TS app 共用的非過線 util。

## 機制：可擴充 registry + 動態 onboarding

- **每端一份薄 profile**：測試 runner + 聚焦執行指令、DB/容器策略、DSL→step 綁法、smoke 定義（scenario ≥ 1）、feature 檔接線與已知地雷、骨架。照現有抽象、保持薄；語法交 Context7。
- **選 stack 接在哪**：`init` 增加「每端選 stack（從 registry 挑或『新增』）」；「新增」觸發 onboarding 子流程；同一機制可被 `technical-research` 重用（plan 中途冒出新端時）。不加新對外指令。
- **onboarding 閘門（使用者選「先審」）**：生 profile + 骨架 → 跑 smoke → **必須 scenario ≥ 1** → **停下，把生成的 harness/骨架 + smoke 結果交使用者審** → 核可後才存入 registry、才用於真需求。無可行 BDD 執行方式 → 停下明講，不硬湊。
- **onboarding 也是「刷新」機制**：既有 stack 要過主版號（.NET 12/14）或改用更好的寫法時，重跑 onboarding 讓 AI 草擬新骨架 → 審 → smoke → 凍成新版 template。平常用凍結的 template（決定性、harness 永遠對、快）。
- **版本一律 init 時解析、不寫死**：骨架用 placeholder（如 `{{REQNROLL_VERSION}}`），init 取當下相容版；只有「stack 身分」級（如 TargetFramework 主版）才固定。
- **template 自檢**：stale template 會讓 smoke 大聲紅（相對於 tech-spec 這類 doc 會安靜 drift）。

## 方案（考慮過的）

1. **固定單 stack（現況）** — 最輕，但不符「任何技術」的意圖。
2. **可擴充已知集合 + 動態 onboarding（選定）** — registry + 每端薄 profile；新 stack AI 生一次、smoke 驗、使用者審後凍結。兼顧彈性與輕量。
3. **真·任意、每次靠 AI 現生** — 最自由，但非決定性、無保證綠基線、harness 易**靜默假綠**。**否決**（使用者已確認維持手寫 template）。

## 留給實作者決定

- profile 的精確 schema / 檔名、registry 的確切目錄命名。
- onboarding 子流程要不要獨立成內部 skill（例如 `stack-onboard`）或併入 init / technical-research。
- `techstack.md` 的生成機制（標記剝除 vs 由 profile 片段組裝）。
- monorepo 泛化後 apps/services/packages 的確切命名與 polyglot 邊界實作。
- `core=Hono` 的 BDD 工具、`mobile=Expo` 的驗收工具（onboarding 時決定）。
- 既有 dotnet / nextjs 併入 registry 的搬法（不斷引用、保 git 歷史）。

## builder-check 解析與定案（reviewer 讀過，以下多為設計者的 call）

**分期**
- **Phase 1（已完成）= 命名／佈局正規化**：端名 canonical 化成 `core`/`web`（`mobile` 預留）、feature 目錄泛化為 `features/<end>/`、佈局搬成 `services/core` + `apps/web` + `packages/shared`。純機械式 rename／restructure；**不**建 registry、**不**加新 stack、**不**插 BFF。
- **Phase 2+（擴充，之後依指示）**：registry ＋ 選 stack 機制、monorepo 殼泛化成可組合片段、onboarding 新 stack（Expo、Hono）、dual-BFF、`packages/contracts`。registry 設計見 `docs/2026-12-08-phase2-stack-registry-design.md`。Hono 的 BDD 工具、Expo 的驗收工具（Maestro/Detox…）、mobile emulator 能否在環境內跑 → 留到該步決定/驗證。

**定案（對應 reviewer 八問）**
1. **BFF 可選、非強制**。只有 web 的專案可直連 core（＝現有模板，不變）；BFF 在「多客戶端 / 需客戶端專屬調整」時才加。→ Phase 1 純結構泛化，**不插入 BFF**。
2. **端可選、可事後加**：`core` 必有（領域+DB+契約），`web`/`mobile` 各自可選；端集合在 init 選定，之後可由 technical-research/onboarding 追加。→ monorepo 骨架是**可組合片段**，非單一整包。Phase 1 只有 core+web；mobile 要等 Expo onboard 後才存在。
3. **端名 canonical 化**：`core`/`web`/`mobile`；feature 目錄泛化為 `specs/truth/features/<end>/`；遷移 `backend→core`、`frontend→web`；audit 腳本、truth-delta、tasks、dsl-refine 改為**吃端名參數**（不再寫死 backend/frontend）。Phase 1 一次機械式 sweep。
4. **polyglot 版型**：TS 共用套件改名 `packages/shared`（避免與 `services/core` 衝突）；root `justfile`/prereq 橫跨 workspace；`core=.NET` 時 .NET solution 以 sibling 存在，橋接只靠「核心 OpenAPI 生成的 typed client」（獨立成 `packages/contracts`，BFF/UI 共用）；`packages/shared` 只留純 TS util（`Result`/`assert`/`ValueOf`），**ProblemDetails 等過線形狀改走契約 codegen、不再手寫**（見 H）。
5. **profile vs 共用規則界線**：跨切面**框架規則**（ProblemDetails/RFC9457、UUID v7、no-auth、truth 單一契約、slice-isolation arch test）維持**共用**、在 profile 之上；**profile 只裝該 stack 的執行機制**（runner、容器策略、DSL→step 綁法、該 stack 的 codegen 如 .NET=NSwag / TS=openapi-ts、smoke 定義、骨架、地雷）。`tech-specs/` 維持每 stack 一份（之後加 Hono/Expo）；profile 與 tech-spec 分開但可同資料夾並置。
6. **registry = plugin 內建；onboarding 是維護者/開發期工作**（在本 plugin repo 產出新 stack 的 template/profile/tech-spec 並 commit）。理由：init 一律從 `${CLAUDE_PLUGIN_ROOT}` 複製，新 stack 必須在 plugin 內才 init 得到。**不做**「使用者在自己專案 runtime 動態擴充 stack」。
7. **驗證**：plugin 無 CI；smoke 由 init 對真實 toolchain 跑。Phase 1 驗證＝對 .NET+Next 跑 init 到底（Docker + Node/pnpm）。**mobile E2E 需模擬器，很可能無法在自動環境跑 → Expo 的 live smoke 走使用者手動（比照 MVP Task 10），留 Phase 2。**
8. **遷移無向後相容**：既有 `api`/`web`、`backend`/`frontend` 直接 `git mv` 到新版型，不留舊路徑。

**本次範圍外（之後再談）**
- 套件 / ORM 等細部技術選型要不要重構（現有 .NET/Next 用的 EF Core、Npgsql… 選得好不好）＝獨立檢視，多 stack 這輪跑完再談。

## 下一步（流程）

1. ✅ 使用者已核可架構 + 關鍵決定；✅ builder-check 完成、上述定案已回填。
2. ✅ **Phase 1：實作完成（命名／佈局正規化；gates 綠），live init smoke 待使用者手動驗收**（見 `docs/plans/2026-12-08-multi-stack-phase1-acceptance.md`）。
   - Phase 1 範圍僅限命名／佈局正規化；registry／選擇／onboarding 與新 stack（Expo mobile、Hono core、dual-BFF、`packages/contracts`）屬 Phase 2。
3. ✅ **Phase 2 第一塊（registry＋init 選 stack＋`stack-onboard` 骨架）：實作完成並在 `main`**（設計 `docs/2026-12-08-phase2-stack-registry-design.md`、計畫 `docs/plans/2026-12-08-phase2-registry-brick.md`）；live smoke 驗收見 `docs/plans/2026-12-08-phase2-registry-acceptance.md`。
4. Phase 2 後續 brick：使用者 2026-12-11「1再來2」改為**不等第 2 次試跑**、依序做（取代 2026-12-09「第 2 次試跑之後再定」）：
   - ✅ `packages/contracts`（2026-12-11；設計 `docs/2026-12-11-packages-contracts-design.md`）
   - ✅ Hono core（2026-12-12；設計 `docs/2026-12-12-hono-core-design.md`、計畫 `docs/plans/2026-12-12-hono-core.md`）：init 改由 profile 驅動、core 可選 .NET／Hono（不推薦），兩 core 的 Tier 1 回應逐探針一致（框架預設行為的已知差異見 `tech-specs/hono-api.md`）
   - Expo mobile：下一塊
   - dual-BFF：尚未排定

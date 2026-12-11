# specforge

Claude Code plugin 形式的 BDD 框架（Claude-only）。使用者只用 `/specify` 與 `/build`，AI 產出規格、程式碼與測試。

## 內容

- `docs/重構計畫.md`：已核准的設計，只記錄定案內容；§10 是尚未決定的事項、§11 是減重候選 backlog（都不擋 MVP）。
- `docs/plans/2026-12-06-specforge-mvp.md`：MVP 實作計畫，10 個 task。Task 1–9 **已完成**（在 `main`）；Task 10（使用者手動 live init smoke）**部分完成、core 待驗**（詳見下一步）。
- `skills/`：移植自 aixbdd 的內部 skill（檔名英文）。MVP（Task 1–9）與 multi-stack Phase 1 的修改**已套用**（命名正規化為 `core`/`web`、佈局 `services/core`+`apps/web`+`packages/shared`）。原版起點為 git tag `aixbdd-baseline`。
- `aixbdd/`：使用者放的 aixbdd 原始碼 clone（自帶 `.git`），只供參考，**不屬於 plugin、不進版控**（已 gitignore）。原本的 `ref/` 已於 2026-12-09 刪除。

## 下一步

MVP（Task 1–9）、multi-stack Phase 1、Phase 2 第一塊（registry＋選 stack＋`stack-onboard` 骨架）都已完成並在 `main`。

- **MVP Task 10 驗收**：Step 3–4（`/specify` new+revise）live 綠（2026-12-10）；Step 1–2（init smoke）web 綠、core 卡本機 Docker；`/build` 尚未 live 測。
- **記錄順序（2026-12-09 定）**：後續 brick（Hono core、Expo mobile、`packages/contracts`、dual-BFF）要在**第 2 次試跑**（完整一輪 `init→/specify→/build→全綠`，§9 步驟 4）之後，再依使用者指示逐塊進行。
- **進行中（2026-12-11）scaffold 技術選型體檢**：套件選擇確認（0 替換）；版本 pin 刷新到 §7 值（Biome 2／ESLint 10／boundaries 7／TS 6.0.x，已套進 web `PLACEHOLDERS.md`，`biome.json` 轉 v2）；web 保留 baseline CSP、`security.md` §4 已同步；§7 登入指引改「外部 IdP 優先、驗 JWT、不自刻」**且不點名 vendor**；`security.md` **新增 §0 資安分層框架**（Tier 1 烘進／Tier 2 慣例／Tier 3 不做；通則＝機制屬 Tier1、app 內容/閾值屬 Tier2；跨端一致以**所有 HTTP 邊界**為界、原生 client 另一組；限流分界＝單實例 in-process[Tier1] vs 跨實例/serverless 需共享 store[Tier2]；含升級觸發條件；Hono/Expo brick 繼承）、G-5 擴涵 prompt／生成碼。**core 硬化**（`dotnet build` 驗過，net10）：rate-limiter（**proxy-safe 全域粗上限預設**、per-IP 留 opt-in、/health 豁免）＋429→ProblemDetails(§139)＋Retry-After≥1s＋`default-src 'none'`；刻意不加 UseForwardedHeaders／UseHttpsRedirection（部署相關，已註解）；`AddValidation` 為 net10 內建（csproj `<InterceptorsNamespaces>` 接 source-gen）。**審查修正（2026-12-11，外部 review 抓到）**：limiter per-IP 在 proxy 後會塌成單一 partition→自我 DoS，改**proxy-safe 全域粗上限預設**＋per-IP opt-in 註解＋`/health` 豁免（build 驗過）；`security.md` §4 backend CSP「未預設」→「已預設」、§0 Tier-1 限流措辭對齊、CLAUDE.md §7 句去重。**使用者 2026-12-11 定**：(a) TS 維持 6.0.x、待 typescript-eslint 支援 7.1 再一步升 7（不雙裝）；(b) 保留 web baseline CSP；(c) §7 去 vendor 名＋資安分層框架定案；(d) SEO 先不做（將來加 OCP-clean 零破壞）。**web 驗綠（2026-12-11，throwaway instantiate）**：pnpm install＋eslint（eslint 10／boundaries 7／typescript-eslint 8 compat）＋biome 2.6.10＋tsc 6.0.3 全綠；順手修 `biome.json`（folder-ignore 去 `/**`＋`useNamingConvention` strictCase:false，ship 0 warning）；負向探針證實 eslint 有在擋（fetch 禁令觸發）。**boundaries 護欄修好（選項 A，2026-12-11 驗綠）**：原 `boundaries/element-types` 是 no-op（兩病灶：①沒 `import/resolver`→extensionless TS import 解不到；②pattern `app/*` 在 folder-mode 不匹配 top-level 檔如 `app/page.tsx`，全 unknown）。修法＝裝 `eslint-import-resolver-typescript@4`＋設 `import/resolver.typescript`＋boundaries 區塊遷 v7 idiom（`element-types`→`dependencies`、`rules`→`policies`、字串→entity selector、`pattern:'app'`+`partialMatch:false`）；負向探針證實 lib→app 現在擋得下（`boundaries/dependencies`），full lint 0 warning（去掉 v7 deprecation 噪音）、骨架無誤報。**web 全 smoke 綠（2026-12-11，無 Docker）**：lint→typecheck→BDD 全過（BDD 1 scenario passed，順帶證實 baseline CSP 不破 render）。**core 全專案 build 綠（2026-12-11，無 Docker）**：full init 複刻（frame＋core skeleton，NuGet 版本即時解析＋EF/Npgsql/AspNet 鎖 major-10＝10.0.16/10.0.4/10.0.16 避 NU1202；Reqnroll 跳 3.3.4、xunit 2.9.3、NSwag 14.8.0）＋`dotnet build -c Release` **0W/0E**（TreatWarningsAsErrors＋analyzers＋NSwag codegen 全過、DotnetApi.dll 出）＝Program.cs 硬化改動在真實專案整合編譯 OK、init core 路徑到 build 這台機器可跑。**待驗**：core `dotnet test` 執行期（需 Docker；Reqnroll Health smoke 靠 Testcontainers postgres；容器 hook 是全域 `[BeforeTestRun]`，ArchUnit 3 測也綁死＋fresh-init 近乎 vacuous，無法 Docker-free 有意義跑）。**待辦**：.NET 兩專案拆分（第 2 次試跑、有 Docker 時）；Hono／Expo brick（第 2 次試跑後，對齊 §0 Tier 1）。**parked**：可重現性（init 即時解析 vs 凍版號進模板）、`biome.json` `$schema` 硬寫 nit。
- **`packages/contracts` brick 完成（2026-12-11，提前做）**：使用者 2026-12-11 redirect「1再來2」把 `packages/contracts` 拉到 Hono/Expo 之前、且不等第 2 次試跑先做（覆寫上面 2026-12-09 的記錄順序）。設計 approach A（中性 client）：新增 frame `packages/contracts`（`@hey-api/openapi-ts`＋`client-fetch` plugin；輸出 gitignore 的 `generated/`；`exports` 指 `generated/index.ts`；**不加 tsconfig／typecheck**＝比照 `packages/shared`，generated code 不嚴格 typecheck，與 web 原本 exclude `lib/api` 一致；openapi-ts 自帶 TS 故不另裝 `typescript`）。web 改「消費 `@proj/contracts`」不再自生（移除 web 的 `openapi-ts.config.ts`／`generate` script／openapi-ts dep＋三處 `lib/api` ignore；加 `@proj/contracts` workspace dep）；init Step 5 加契約 generate（web smoke 前）。design＝`docs/2026-12-11-packages-contracts-design.md`、plan＝`docs/plans/2026-12-11-packages-contracts.md`。**Docker-free 驗綠**：fresh instantiate（17 npm pin 即時解析、無殘留 placeholder）→pnpm install→`pnpm --filter @proj/contracts generate`（4 檔含 `index.ts`，空 `paths`＋`$ref` OK）→web lint 0／typecheck 0／BDD 1 passed。4 commits（`4345c8c` contracts、`97f8dcd` web rewire、`9b48059` doc-sync；＋本 CLAUDE/doc commit）在 `main`，**未推**。**final review＝self-review**（未派 subagent；已向使用者 offer fresh-subagent review 作更強 gate）。**順手修**：`techstack.template.md`（填值後 ship 進 user 的 `specs/truth/techstack.md`）client-next→client-fetch＋標 `packages/contracts`、`TypeScript 5`→`6`（pre-existing）；web `profile.md` techstack 片段。**待跟進（deferred，surfaced 給使用者）**：`tech-specs/nextjs-web.md`＋`typescript.md` 仍描述 web 舊的自生模型（`openapi-ts.config.ts`／`lib/api`／`client-next`）→留待專門 doc-sync（超出本 brick 核准範圍、authority ref 需謹慎、/build 會另讀 skeleton 真相、第 2 次試跑會 exercise /build）。**下一塊**＝Hono core→Expo mobile（使用者「1再來2」順序；各自 brainstorm→design→plan，繼承 §0 Tier 1／原生 client delta；本機無法全驗＝Hono 需 Docker、Expo 需模擬器）。

沿用 `superpowers` 流程（brainstorm→plan→實作）。

## 規則

- 只依 `docs/` 裡的定案內容做事；沒寫的就問使用者，不要從 git 歷史或其他專案（如 `C:\ICA`）撿回舊決策。
- 檔名、目錄名一律英文（ASCII）；檔案內容可以是中文。
- 使用者偏好：
  - 專案要輕：只有能讓我們少維護東西的工具才採用。
  - 需求問題問使用者，技術問題自己決定。
  - 要使用者決定時，用選擇題，附上背景說明和推薦選項。

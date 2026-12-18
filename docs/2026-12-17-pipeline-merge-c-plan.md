# Pipeline 合併（C）實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL：用 superpowers:subagent-driven-development 或 superpowers:executing-plans 逐 milestone 執行；步驟用 `- [ ]` 追蹤。

**Goal：** 執行 §C——把 18 支 skill 併成 13 支（刪 `truth-delta`、`bdd`+`tasks`→`implement`、`gherkin-and-dsl`→`dsl-refine`、`clarify`→`_shared` 文件），truth 改動改用 git diff 計算，並清掉既有 pipeline 的過度設計。

**Architecture：** worker／入口兩種版型（`docs/skill-template.md`）；truth 改動不再手寫紀錄，由 `/build` 以 `git diff <base> -- specs/truth` 推導；每個 milestone 靜態綠即 commit，彼此可獨立驗。

**Tech Stack：** Claude Code plugin skill（Markdown + TS script，Node 直跑）。

**Spec：** `docs/2026-12-12-slim-and-real-design.md` §C；`docs/重構計畫.md` §5／§6 與 skill 對應（`/build` ← … 那行）。

## Global Constraints
- 結果恰好 **13 支**：api-plan、build、constitution、data-plan、dsl-refine、implement、init、spec-by-example、specify、system-analysis、technical-research、ui-plan、write-spec。
- 所有 skill 照 `docs/skill-template.md`（不是設計文件 §C〈skill 的新寫法〉的四塊——那條已被 2026-12-17 取代；本計畫順手改掉）。
- 檔名／目錄名 ASCII；script 一律 TS。
- 靜態閘門（**每個 milestone 都跑**）：`node --test "scripts/*.test.ts" "skills/dsl-refine/scripts/*.test.ts"`、`node scripts/check-skills.ts`、`node scripts/check-registry.ts` 全綠。（gherkin 併入 dsl-refine 後測試路徑改 dsl-refine，見 M4，M4 之前仍用舊路徑。）
- `check-skills` 擋**懸空 `specforge:`／`_shared/` 參照**＝刪／併 skill 的安全網。

## Review Focus（spec 沒明說、做錯會咬人）
- 刪 `truth-delta` 後 git diff 要頂住它 3 個職責：**原因**、**語意單元對應**（測試對齊）、**高影響確認 gate**；gate 不能跟著消失。
- `clarify` 從「可委派 skill」變「照做文件」後，caller 改自己問，問答預算（單輪 1–3、session ≤5）與不腦補仍成立。
- 併 `bdd`+`tasks`→`implement` 後，§6 **三道關卡**（先紅後綠、獨立 Claude 審測試一次、綠後重構）不能被精簡掉。
- `/build` 改 base-commit diff 續跑後，中斷再跑不重做已完成、也不漏未完成。
- 刪各 skill「停下來問技術問題」條文後，唯二該停的（techstack 衝突、規格結構變更）要停；規格結構變更的確認現在沒有任何 skill 在做，由 M1 加上。

---

### M1 — 刪 truth-delta + 改用 git diff（＝髒點1）
**決策（執行者無法自行定）：** truth-delta 3 職責新家——高影響 gate → `/build` 的「規格結構變更確認」+ caller 依 `_shared/clarify-and-gaps.md` 停下來問；ADD/MODIFY/DELETE 清單 → `git diff <base> -- specs/truth` 推導；原因 → `/build` 收尾白話報告。

- [ ] 刪 `skills/truth-delta/`
- [ ] api-plan／data-plan／dsl-refine／technical-research：Phase 4 去掉 truth-delta 委派，改直接向呼叫者回報本輪改動列；frontmatter desc 同步
- [ ] `/build`：開頭記 base commit；續跑看 `git diff <base> -- specs/truth` + 測試結果（不看勾選）；收尾白話列出本輪 specs 改了什麼
- [ ] `/build` 加規格結構變更的確認（觸發條件見 `重構計畫.md` §5）：API 與資料設計做完、寫介面 Gherkin 前（system-analysis 之後、dsl-refine 之前），有新增資料表、破壞性資料變更或契約結構變更，就停下來列出白話摘要與實際 diff 給使用者確認；實作途中碰到也停
- [ ] `/build` 收尾報告也列出 `just audit`（有已知漏洞的套件；離線查不到就照實寫，不算失敗）與 `just migration-report <base>`（這一輪有風險的 migration：破壞性的、要先處理舊資料的）；只列出、不讓檢查變紅，skill 只呼叫 just 指令（設計文件 G ①③）
- [ ] write-spec：`new` 不再建 `truth-delta.md` 骨架、handoff 不報它
- [ ] 清掉**所有** `specforge:truth-delta` / `truth-delta.md` 參照（含 bdd/implement/tasks 的 rule）
- [ ] 靜態閘門綠 → commit

### M2 — clarify → _shared 文件
**決策：** clarify 的提問程序與版型（`clarify-question-round.md`、`clarify-log.md` 重點）併進 `_shared/clarify-and-gaps.md`；write-spec 的 techstack 衝突 MUST 提問保持 inline、不受預算限制。

- [ ] 把 clarify 程序＋版型併進 `skills/_shared/clarify-and-gaps.md`
- [ ] rewire 所有 caller（api-plan、bdd、constitution、data-plan、dsl-refine、spec-by-example、system-analysis、technical-research、ui-plan、write-spec 及其 rule/template）：「呼叫 specforge:clarify」→「依 `_shared/clarify-and-gaps.md` 直接問」
- [ ] 刪 `skills/clarify/`
- [ ] 靜態閘門綠 → commit

### M3 — bdd + tasks → implement；tasks.md 縮一份清單
**決策：** 併後 implement 的 phase（對齊 → 拆 tasks.md → 逐 feature 紅／綠(獨立 Claude 審)／重構 → 收尾）；保留 §6 三關卡；green 規則縮一句；拿掉 per-DSL subagent、per-產物 quality gate、Foundational「只做／不做」。

- [ ] 設計併後 implement 的 SOP（worker 版型），併入 bdd red/green/refactor + tasks 拆解
- [ ] 需要的 rules/templates 併進 `implement/`；tasks.md 模板改成一行一 feature（紅→綠→重構）+ 末行跑全部測試
- [ ] 刪 `skills/bdd/`、`skills/tasks/`；rewire build（step 5+6 合一）與 handoff 的 `specforge:tasks`／`specforge:bdd`
- [ ] tasks.md 仍用 `- [ ]`／`- [x]`：/specify 靠「還有沒有 `- [ ]`」判斷開新一輪還是修訂
- [ ] 實作途中發現資料結構要改：一律回 data-plan 先改 DBML（build 的 ② 交回上游）
- [ ] 靜態閘門綠 → commit

### M4 — gherkin-and-dsl → dsl-refine
**決策：** audit 腳本搬 `skills/dsl-refine/scripts/`；dsl-refine Phase 3 的「呼叫 specforge:gherkin-and-dsl」改成直接做＋跑稽核腳本。

- [ ] 併 SOP；搬 `STANDARDS.md`、`examples.md`、`scripts/audit_feature_dsl_topology.ts`(+test) 到 dsl-refine
- [ ] 改路徑：build step 4、`CLAUDE.md` 驗證指令、任何相對 import
- [ ] 稽核每一端各跑一次（`--root specs/truth/features/<端>/`），現在是整個 `specs/truth/features/` 跑一次
- [ ] 刪 `skills/gherkin-and-dsl/`
- [ ] 靜態閘門綠（新測試路徑）→ commit

### M5 — 清過度設計 + spec 模板 + 其餘 §C + 文件
- [ ] 各 skill 刪「停下來問技術問題」條文（只留 techstack 衝突、規格結構變更兩個停點）
- [ ] write-spec spec 模板縮三塊（故事／規則與邊界／關鍵實體）；範例只留電商；拿掉 NFR-002 本機時間
- [ ] constitution 讀取統一「存在才讀」；`_shared` 加「誰決定」表；G② 「現在時間是…」測試句的 DSL 落點
- [ ] ui-plan 只在 /specify 跑：system-analysis 不再把 UI 介面交給 ui-plan；/build 發現缺雛形時當成 ③，停下來問使用者
- [ ] techstack.md 只有 init 產生的那一份格式：刪 technical-research 的 `templates/techstack.md`；technical-research 只在需要新技術時提出選項，使用者決定後才增修
- [ ] /build 鏈的 skill（technical-research、system-analysis、api-plan、data-plan、dsl-refine、implement）最後回報給呼叫它的 skill，不直接對使用者（2026-12-13 定案）
- [ ] /build 最後一步改成 `just check` 全綠（現在是「跑全部測試」）
- [ ] 更新 docs：`重構計畫.md` 的 skill 對應（`/build` 那行）標合併完成；設計文件 §C〈skill 的新寫法〉改指 `docs/skill-template.md`、§C 標完成；`CLAUDE.md`（skill 數）
- [ ] 靜態閘門綠 → commit

### M6 — eval 回歸 + 收尾
- [ ] 查 `evals/*/scaffold.sh` 有沒有引用到被刪 skill，順手修；graders 若依賴舊行為一併更新
- [ ] 跑 `claude plugin eval .`（techstack-conflict、revise-unfinished-plan）
- [ ] 全靜態綠、確認 13 支 → push

## 備註
- **驗證**：`node scripts/real-run.ts` 只驗模板、不跑 skill；這批改的是 skill，靠靜態閘門 + 2 eval + 人工審查。端到端 /build 驗收留到 E。
- 體量大，建議 **milestone 逐個做、各自 commit**，可能跨多個 session。M1→M5 有先後依賴（M1 的 git-diff 機制是 M3 續跑的前提；M2 的 clarify inline 影響 M3/M5 的條文清理），照順序走最穩。

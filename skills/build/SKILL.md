---
name: build
description: 實作與建置的入口。對 `/specify` 產出的 plan package 依序跑技術研究、系統分析、DSL 精煉、稽核、拆任務、實作，直到 `tasks.md` 全部勾完且測試全綠。可中斷後續跑。
user-invocable: true
---

# Build

`build` 是使用者把已審過的需求變成程式碼與測試的唯一入口。它只負責排序內部 skill、判斷續跑點與處理中途問題，不重做各 skill 的內部邏輯。作用對象是 `/specify` 建立的 plan package：`specs/plans/NNN-<slug>/`（取編號最大的一輪）。

# SOP

依序執行，每一步都以 Skill tool 呼叫：

1. `specforge:technical-research`。
2. `specforge:system-analysis`（內部委派 `api-plan`、`data-plan`）。
3. `specforge:dsl-refine`。
4. 稽核腳本：`node ${CLAUDE_PLUGIN_ROOT}/skills/gherkin-and-dsl/scripts/audit_feature_dsl_topology.ts --root <features-root>`（plan package 時 `<features-root>` 為產品專案的 `specs/truth/features/`）。失敗（exit 1）就回到 `specforge:dsl-refine` 修正再跑，最多 3 輪；3 輪後仍失敗就停下來向使用者回報，不得默默往下走。
5. `specforge:tasks`。
6. `specforge:implement`，重複到 `tasks.md` 每一項都已勾選。
7. 跑全部測試，回報 scenario 數與結果。測試紅了就修產品碼；core 的 Tier 1 smoke 不得為了過測試而修改（security.md G-8）。

## 續跑

每一步開始前，先檢查該步的產出是否已存在，且與 `truth-delta.md` 一致：是就跳過，否就執行該步。`tasks.md` 已勾選 `- [x]` 的項目一律不重做。

## 中途問題分三級

- **① 一般技術缺口：** 不停、不問，選最小、最可逆的方案並揭露風險。
- **② 介面 Gherkin／DSL 矛盾或無法唯一落地：** 交回上游（`dsl-refine` 等）由 AI 修正，不動使用者審過的驗收 Gherkin，也不在程式碼裡偷偷吸收。
- **③ 需要改驗收 Gherkin（需求本身有問題）：**
  1. 停下來問使用者。
  2. 呼叫 `specforge:write-spec`（revise 模式）與 `specforge:spec-by-example` 更新 spec 與驗收 Gherkin。
  3. 給使用者看差異，確認後才繼續。
  4. 依 `truth-delta.md` 從受影響的步驟接著跑，不重做不受影響的部分。

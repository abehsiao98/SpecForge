---
name: write-bindings
description: 替審過的每一句 Gherkin 寫綁定，說明每一端怎麼做、檢查什麼，需要時在審過的規則底下加例子。別的 skill 叫它時使用。不用於使用者審的驗收 Gherkin，那是 write-acceptance-rules。
user-invocable: false
context: fork
background: false
---

# SOP

## Phase 1 寫綁定

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/report.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/gherkin.md`、`rules/bindings.md`、`rules/checks.md`、`rules/examples.md`、`templates/bindings.yaml`
2. [READ] `specs/plans/{{round}}/tasks.md`：這次要做的那一行，和底下還沒打勾的每一件
3. [READ] `specs/truth/techstack.md`：有哪幾端和「設計慣例」
4. [IF] 有 `.claude/constitution/`：
   - [LOAD] `.claude/constitution/`：每一份專案規範
5. [READ] `specs/truth/features/`：每一個 feature，和現有的 `bindings.yaml`
6. [READ] `specs/truth/data/`、`specs/truth/contracts/`：資料模型和 API 契約
7. [IF] 有雛形：
   - [READ] 最新的雛形：每一個畫面的字、欄位的名稱、按鈕和每一種狀態
8. [EDIT] `specs/truth/features/{{feature}}.ai.feature`：要加的例子
9. [EDIT] `specs/truth/features/bindings.yaml`：還沒有綁定的句子、對不上規格的綁定，和沒有任何一句用到的
10. [RUN] `just generate`
11. [RUN] `just accept check`
12. [CHECK] 綁定和加的例子：對照每一句 Gherkin、每一條規定，和指令列出的每一個問題
13. [SHOW] 回報：照規定寫，附上加了哪些例子和原因
14. [END]

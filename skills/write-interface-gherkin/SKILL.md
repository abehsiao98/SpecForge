---
name: write-interface-gherkin
description: 把審過的規則寫成每一端各自要通過的 Gherkin，和解釋每一句怎麼做、怎麼驗的 DSL。別的 skill 叫它時使用。不用於使用者審的驗收 Gherkin，那是 write-acceptance-gherkin。
user-invocable: false
context: fork
background: false
---

# SOP

對話壓縮過之後：讀過的規定已經不在了，先重讀第一個 Phase 和目前這個 Phase [LOAD] 的檔案，再接著做

## Phase 1 寫每一端的 Gherkin 和 DSL

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/report.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/gherkin.md`、`rules/interface.md`、`rules/dsl.md`、`templates/dsl.md`
2. [READ] `specs/plans/{{round}}/tasks.md`：這次要做的那一行，和底下還沒打勾的每一件
3. [READ] `specs/truth/techstack.md`：有哪幾端和「設計慣例」
4. [IF] 有 `.claude/constitution/`：
   - [READ] `.claude/constitution/`：每一份專案規範
5. [READ] `specs/plans/{{round}}/acceptance/`：每一份驗收 Gherkin，說明也要讀
6. [IF] 有雛形：
   - [READ] 最新的雛形：每一個畫面的字、按鈕和每一種狀態
7. [READ] `specs/truth/data/`、`specs/truth/contracts/`：資料模型和 API 契約
8. [READ] `specs/truth/features/`：每一端現有的 feature 和 `dsl.md`
9. [EDIT] `specs/truth/features/`：這一輪改掉和刪掉的規則，和用到它們的句子
10. [WRITE] `specs/truth/features/{{end}}/{{module}}/`：這一輪新增的規則和句子
11. [CHECK] 每一端的 Gherkin 和 DSL：對照每一條驗收規則和每一條規定
12. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/audit.ts" {{round}}`
13. [CHECK] 每一端的 Gherkin 和 DSL：對照稽核列出的每一個問題，改過就再跑一次
14. [SHOW] 回報：照規定寫
15. [END]

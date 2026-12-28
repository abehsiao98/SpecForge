---
name: write-acceptance-rules
description: 把這一輪的需求寫成使用者審的驗收 Gherkin。別的 skill 叫它時使用。不用於使用者直接說的需求，那是 discuss-requirements。
user-invocable: false
context: fork
background: false
---

# SOP

## Phase 1 寫驗收 Gherkin

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/report.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/gherkin.md`、`rules/acceptance.md`、`templates/acceptance.feature`
2. [IF] 有 `.claude/constitution/`：
   - [LOAD] `.claude/constitution/`：每一份專案規範
3. [READ] `specs/truth/techstack.md`：這個專案有哪些技術
4. [FIND] 審過的怎麼寫：找以前的輪的 `acceptance/`，用最後寫到它的那一份，說到樣子的找最新的雛形
5. [IF] 這一輪已經有驗收 Gherkin：
   - [EDIT] `specs/plans/{{round}}/acceptance/`：叫這個 skill 時附上的每一件
6. [IF] 這一輪還沒有驗收 Gherkin：
   - [WRITE] `specs/plans/{{round}}/acceptance/`：照範本填
7. [CHECK] 每一份 feature：對照附上的每一件和每一條規定
8. [SHOW] 回報：照規定寫
9. [END]

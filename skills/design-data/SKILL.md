---
name: design-data
description: 依審過的規則設計或修改整個系統的資料模型。別的 skill 叫它時使用。不用於使用者直接說的需求，那是 specify。
user-invocable: false
context: fork
background: false
---

# SOP

對話壓縮過之後：讀過的規定已經不在了，先重讀第一個 Phase 和目前這個 Phase [LOAD] 的檔案，再接著做

## Phase 1 設計資料模型

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/report.md`、`rules/data-model.md`
2. [READ] `specs/plans/{{round}}/tasks.md`：這次要做的那一行，和底下還沒打勾的每一件
3. [READ] `specs/truth/techstack.md`：「設計慣例」
4. [IF] 有 `.claude/constitution/`：
   - [LOAD] `.claude/constitution/`：每一份專案規範
5. [READ] `specs/plans/{{round}}/acceptance/`：每一份驗收 Gherkin，說明也要讀
6. [IF] 已經有資料模型：
   - [FIND] 改掉和刪掉的規則用到的欄位：`specs/truth/features/` 還有沒有別的規則要用
   - [EDIT] `specs/truth/data/data-model.dbml`：這一輪新增、改掉和刪掉的規則會動到的地方
7. [IF] 還沒有資料模型：
   - [LOAD] `templates/data-model.dbml`
   - [WRITE] `specs/truth/data/data-model.dbml`：照範本寫
8. [CHECK] 資料模型：對照每一條驗收規則、每一條設計慣例和每一條規定
9. [SHOW] 回報：照規定寫
10. [END]

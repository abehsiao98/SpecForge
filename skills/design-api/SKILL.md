---
name: design-api
description: 依審過的規則、雛形和資料模型設計或修改 API 契約，並重新產生契約的程式。別的 skill 叫它時使用。不用於使用者直接說的需求，那是 specify。
user-invocable: false
context: fork
background: false
---

# SOP

對話壓縮過之後：讀過的規定已經不在了，先重讀第一個 Phase 和目前這個 Phase [LOAD] 的檔案，再接著做

## Phase 1 設計 API 契約

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/report.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/checks.md`、`rules/api.md`
2. [READ] `specs/plans/{{round}}/tasks.md`：這次要做的那一行，和底下還沒打勾的每一件
3. [READ] `specs/truth/techstack.md`：「設計慣例」
4. [IF] 有 `.claude/constitution/`：
   - [READ] `.claude/constitution/`：每一份專案規範
5. [READ] `specs/plans/{{round}}/acceptance/`：每一份驗收 Gherkin，說明也要讀
6. [IF] 有雛形：
   - [READ] 最新的雛形：每一個畫面顯示什麼、送出什麼
7. [READ] `specs/truth/data/data-model.dbml`：每一張資料表
8. [READ] `specs/truth/contracts/`：現有的每一個操作和資料形狀
9. [IF] 要新增一組 API：
   - [LOAD] `templates/group.yaml`、`templates/schemas.yaml`
   - [WRITE] `specs/truth/contracts/groups/{{group}}.yaml`：照範本寫
   - [WRITE] `specs/truth/contracts/components/schemas/{{group}}.yaml`：照範本寫
10. [EDIT] `specs/truth/contracts/`：這一輪新增、改掉和刪掉的規則會動到的地方
11. [CHECK] 契約：對照每一條驗收規則、雛形的每一個動作、每一條設計慣例和每一條規定
12. [RUN] `just lint-contracts`
13. [RUN] `just generate`
14. [CHECK] 契約：對照兩個指令列出的每一個問題，改過就再跑一次
15. [SHOW] 回報：照規定寫
16. [END]

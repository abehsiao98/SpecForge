---
name: write-tests
description: 把一端的 Gherkin 和 DSL 寫成會跑的測試，產品還沒做時先正確地紅。別的 skill 叫它時使用。不用於寫產品的程式和跑全部的檢查。
user-invocable: false
context: fork
background: false
---

# SOP

對話壓縮過之後：讀過的規定已經不在了，先重讀第一個 Phase 和目前這個 Phase [LOAD] 的檔案，再接著做

## Phase 1 寫測試

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/report.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/checks.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/code.md`、`rules/tests.md`
2. [READ] `specs/plans/{{round}}/tasks.md`：這次要做的那一端、底下還沒打勾的每一件，和那一端有哪幾個 feature
3. [READ] `specs/truth/techstack.md`：那一端用什麼測試
4. [IF] 有 `.claude/constitution/`：
   - [READ] `.claude/constitution/`：每一份專案規範
5. [RUN] `git diff {{start_commit}} -- specs/truth/features/{{end}}`
6. [READ] `specs/truth/features/{{end}}/`：這一輪的每一個 feature，和每一份 `dsl.md`
7. [READ] `specs/truth/data/`、`specs/truth/contracts/`：這些 feature 用到的資料表和 API
8. [IF] 那一端有畫面：
   - [READ] 最新的雛形：畫面上的字、標籤和每一種狀態
9. [FIND] 那一端現有的測試程式：放在哪裡、每一個步驟和共用的工具
10. [EDIT] `{{test_path}}`：改過和刪掉的句子
11. [WRITE] `{{test_path}}`：還沒有步驟的每一句
12. [RUN] `{{end_check_commands}}`
13. [RUN] `{{feature_test_command}}`
14. [CHECK] 測試：對照每一句 DSL、每一條規定、檢查列出的每一個問題和每一題紅的原因，改過就再跑一次
15. [SHOW] 回報：照規定寫，附上每一個 feature 有幾題、幾題是紅的
16. [END]

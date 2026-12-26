---
name: review-tests
description: 找出產品做錯了、一端的測試卻還是會過的地方，只讀不改。別的 skill 叫它時使用。不用於檢查程式的寫法和跑測試。
user-invocable: false
context: fork
agent: specforge:reader
background: false
---

# SOP

對話壓縮過之後：讀過的規定已經不在了，先重讀第一個 Phase 和目前這個 Phase [LOAD] 的檔案，再接著做

## Phase 1 審測試

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/report.md`、`rules/review.md`
2. [READ] `specs/plans/{{round}}/tasks.md`：這次要審的那一端、底下還沒打勾的每一件，和那一端有哪幾個 feature
3. [IF] 有 `.claude/constitution/`：
   - [READ] `.claude/constitution/`：每一份專案規範
4. [READ] `specs/plans/{{round}}/acceptance/`：每一份驗收 Gherkin
5. [READ] `specs/truth/features/{{end}}/`：這一輪的每一個 feature，和每一份 `dsl.md`
6. [FIND] 那一端的測試程式：放在哪裡
7. [READ] `{{test_path}}`：這些 feature 用到的每一個步驟和共用的工具
8. [FIND] 會放過錯誤的測試：每一條驗收規則、每一個例子和每一句 DSL 都對一遍
9. [CHECK] 找到的每一個問題：對照每一條規定，不算問題的拿掉
10. [SHOW] 回報：照規定寫，附上對過幾條規則、幾句 DSL
11. [END]

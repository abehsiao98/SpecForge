---
name: judge-mutants
description: 故意改壞一個後端 feature 的程式，判斷沒有測試變紅的是多餘的程式、不用管的還是測試的漏洞，只刪多餘的程式。別的 skill 叫它時使用。不用於做新功能、整理寫法和改測試。
user-invocable: false
context: fork
background: false
---

# SOP

## Phase 1 找出沒抓到的

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/report.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/checks.md`、`rules/mutants.md`
2. [READ] `specs/plans/{{round}}/tasks.md`：突變測試那一行，和底下的每一件
3. [IF] 有 `.claude/constitution/`：
   - [LOAD] `.claude/constitution/`：每一份專案規範
4. [READ] `specs/truth/features/`：這個 feature 的規則、AI 加的例子和 `bindings.yaml`
5. [RUN] `git diff --stat {{start_commit}}`
6. [RUN] `git status --short --untracked-files=all`
7. [FIND] 這個 feature 的程式：剛才列出的檔案裡，它用到的每一個
8. [IF] 這個 feature 已經整個刪掉，或這一輪沒有改到它的 `core` 程式：
   - [SHOW] 回報：這一行做完了，寫為什麼不用改壞
   - [END]
9. [RUN] `just mutate {{start_commit}} {{feature}} {{files}}`
10. [READ] `{{product_code}}`：沒有測試變紅的每一處和它的前後
11. [FIND] 每一處是哪一種：對照審過的規則、契約、最新的雛形、`.claude/rules/` 和專案規範
12. [CHECK] 每一處的種類：對照每一條規定
13. [IF] 沒有多餘的程式，或叫這個 skill 時說先不要動手：
   - [SHOW] 回報：照規定寫
   - [END]
14. [GOTO]「刪掉多餘的程式」

## Phase 2 刪掉多餘的程式

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/checks.md`、`rules/mutants.md`
2. [EDIT] `{{product_code}}`：只刪多餘的每一處
3. [RUN] `{{end_check_commands}}`
4. [RUN] `{{feature_test_command}}`
5. [CHECK] 刪過的程式：對照檢查和測試列出的每一個問題
6. [IF] 改了 3 次還有沒過的：
   - [EDIT] `{{product_code}}`：把刪掉的加回去
7. [SHOW] 回報：照規定寫
8. [END]

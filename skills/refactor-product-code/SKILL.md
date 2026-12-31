---
name: refactor-product-code
description: 整理一個測試已經通過的 feature 的程式，只改寫法，不改做的事。別的 skill 叫它時使用。不用於做新功能、修錯和改測試。
user-invocable: false
context: fork
background: false
---

# SOP

## Phase 1 找出要整理的

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/report.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/code.md`、`rules/problems.md`、`rules/patterns.md`、`rules/limits.md`
2. [READ] `specs/plans/{{round}}/tasks.md`：這次要整理的那一行，和底下還沒打勾的每一件
3. [IF] 有 `.claude/constitution/`：
   - [LOAD] `.claude/constitution/`：每一份專案規範
4. [READ] `specs/truth/features/{{feature}}.feature`：這個 feature 的每一條規則
5. [RUN] `git diff --stat {{start_commit}}`
6. [RUN] `git status --short --untracked-files=all`
7. [FIND] 這個 feature 的程式：剛才列出的檔案裡，它用到的每一個
8. [READ] `{{product_code}}`：找到的每一個檔案
9. [FIND] 要整理的地方：每一個檔案對照每一種問題
10. [CHECK] 找到的每一個地方和改法：對照每一條規定，不算問題的拿掉
11. [IF] 沒有要整理的，或叫這個 skill 時說先不要動手：
   - [SHOW] 回報：照規定寫，附上找到的每一個地方和改法
   - [END]
12. [GOTO]「整理程式」

## Phase 2 整理程式

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/checks.md`、`rules/limits.md`
2. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/snapshot.ts" save`
3. [EDIT] `{{product_code}}`：找到的每一個地方
4. [RUN] `{{end_check_commands}}`
5. [RUN] `{{feature_test_command}}`
6. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/snapshot.ts" changed`
7. [CHECK] 改過的程式：對照每一條規定、列出的檔案，和檢查、測試列出的每一個問題
8. [IF] 改了 3 次還有沒過的，或要改不能動的檔案才會過：
   - [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/snapshot.ts" restore`
9. [SHOW] 回報：照規定寫
10. [END]

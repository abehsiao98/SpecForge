---
name: review-bindings
description: 審綁定和 AI 加的例子，找出沒有做到或驗到那句話的地方，只讀不改。別的 skill 叫它時使用。不用於檢查程式的寫法和跑測試。
user-invocable: false
context: fork
agent: specforge:reader
background: false
---

# SOP

## Phase 1 審綁定

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/report.md`、`rules/review.md`
2. [READ] `specs/plans/{{round}}/tasks.md`：審綁定那一行，和底下還沒打勾的每一件
3. [IF] 有 `.claude/constitution/`：
   - [LOAD] `.claude/constitution/`：每一份專案規範
4. [READ] `specs/truth/features/`：每一個 feature、AI 加的例子和 `bindings.yaml`
5. [READ] `specs/truth/data/`、`specs/truth/contracts/`：綁定用到的資料表和操作
6. [IF] 有雛形：
   - [READ] 最新的雛形：綁定用到的畫面
7. [READ] `packages/acceptance/actions.ts`：綁定用到的動作
8. [FIND] 有問題的綁定和例子：每一句、每一個 `skip`、每一個 `green` 和每一個 AI 加的例子都對一遍
9. [CHECK] 找到的每一個問題：對照每一條規定，不算問題的拿掉
10. [SHOW] 回報：照規定寫，附上對過幾句、幾個例子
11. [END]

---
name: new-project
description: 在現在的資料夾建立新的產品專案：檢查電腦裝的工具，問專案名稱和 core 用哪一種，再產生骨架、安裝和跑過全部檢查。使用者要開始一個新專案時使用，一個專案只做一次。不用於寫需求，那是 discuss-requirements，也不用於更新已經建好的專案。
disable-model-invocation: true
---

# SOP

對話壓縮過之後：摘要不算讀過檔案，從第一個 Phase 重新開始，使用者回答過的不再問

## Phase 1 決定要建立什麼

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`
2. [IF] 已經有 `specs/truth/techstack.md`：
   - [SHOW] 已經建好了：這個資料夾有專案了，寫需求用 `/discuss-requirements`
   - [END]
3. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/new-project.ts" probe`
4. [IF] 腳本說這個資料夾在別的 git repo 裡，或印出來的 `tools` 有 `ok` 是 `false` 的：
   - [LOAD] `rules/output.md`
   - [SHOW] 還不能建的原因：照規定寫
   - [END]
5. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/ask.md`、`rules/questions.md`
6. [IF] 使用者還沒說名稱，或有好幾種可以選的端還沒選：
   - [ASK] 還沒說的那幾件：照規定問
7. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/new-project.ts" names '{{title}}'`
8. [IF] 腳本說名稱有不能用的字：
   - [ASK] 新的名稱：附上腳本說的原因
   - [GOTO]「決定要建立什麼」
9. [IF] 腳本說沒有能用的英文代號，或使用者說了要用哪一個：
   - [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/new-project.ts" names '{{title}}' --name {{name}}`
10. [CONFIRM] 要建立的專案：照規定列出
11. [IF] 使用者要改：
   - [GOTO]「決定要建立什麼」
12. [GOTO]「建立專案」

## Phase 2 建立專案

1. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/new-project.ts" create '{{title}}' --name {{name}} --{{end}} {{stack}}`：每一端都帶，在背景執行，等它自己結束
2. [LOAD] `rules/output.md`
3. [CHOOSE] 結果是哪一種：
   - 印出了 `✔ 專案`：[SHOW] 建好了：照規定寫
   - 沒有印出：[SHOW] 沒建好：照規定寫
4. [END]

---
name: write-acceptance-gherkin
description: 把這一輪的需求寫成使用者審的驗收 Gherkin。別的 skill 叫它時使用。不用於使用者直接說的需求，那是 specify。
user-invocable: false
---

# SOP

對話壓縮過之後：讀過的規定已經不在了，先重讀第一個 Phase 和目前這個 Phase [LOAD] 的檔案，再接著做

## Phase 1 寫驗收 Gherkin

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/ask.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/gherkin.md`、`rules/acceptance.md`、`templates/acceptance.feature`
2. [FIND] 這一輪要改掉或刪掉的舊規則：找以前的輪的 `acceptance/`，用最後寫到它的那一份
3. [IF] 這一輪已經有驗收 Gherkin：
   - [EDIT] `specs/plans/{{round}}/acceptance/`：使用者說要加的、要改的、要拿掉的，回答過的每一題，和 AI 決定、會影響結果的做法
4. [IF] 這一輪還沒有驗收 Gherkin：
   - [WRITE] `specs/plans/{{round}}/acceptance/`：照範本填
5. [CHECK] 每一份 feature：對照使用者說的每一句和每一條規定
6. [END]

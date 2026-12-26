---
name: draw-prototype
description: 把這一輪的畫面畫成點得動的靜態網頁雛形。別的 skill 叫它時使用。不用於使用者直接說的畫面修改，那是 specify。
user-invocable: false
---

# SOP

對話壓縮過之後：讀過的規定已經不在了，先重讀第一個 Phase 和目前這個 Phase [LOAD] 的檔案，再接著做

## Phase 1 畫雛形

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/ask.md`、`rules/prototype.md`
2. [READ] `specs/plans/{{round}}/acceptance/`：每一份驗收 Gherkin
3. [FIND] 最新的雛形：在 `specs/plans/` 的哪一輪，就是 `{{latest_ui_round}}`
4. [IF] 最新的雛形是以前的輪的：
   - [COPY] `specs/plans/{{latest_ui_round}}/ui/` 到 `specs/plans/{{round}}/ui/`
5. [IF] 這一輪已經有雛形，剛複製過來的也算：
   - [EDIT] `specs/plans/{{round}}/ui/`：和驗收 Gherkin 對不上的畫面、要新增的畫面，和回答過的每一題
6. [IF] 從來沒有雛形：
   - [LOAD] `templates/page.html`、`templates/style.css`、`templates/data.js`
   - [WRITE] `specs/plans/{{round}}/ui/`：照範本畫每一個畫面
7. [CHECK] 雛形：對照每一個故事和每一條規定
8. [END]

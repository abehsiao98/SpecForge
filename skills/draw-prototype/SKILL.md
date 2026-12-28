---
name: draw-prototype
description: 把這一輪的畫面畫成點得動的靜態網頁雛形。別的 skill 叫它時使用。不用於使用者直接說的畫面修改，那是 discuss-requirements。
user-invocable: false
context: fork
background: false
---

# SOP

## Phase 1 畫雛形

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/report.md`、`rules/prototype.md`
2. [IF] 有 `.claude/constitution/`：
   - [LOAD] `.claude/constitution/`：每一份專案規範
3. [READ] `specs/plans/{{round}}/acceptance/`：每一份驗收 Gherkin
4. [IF] 叫這個 skill 時寫的是 `tasks.md` 的「雛形」：
   - [READ] `specs/plans/{{round}}/tasks.md`：「雛形」那一行底下還沒打勾的每一件
5. [FIND] 最新的雛形：在 `specs/plans/` 的哪一輪，就是 `{{latest_ui_round}}`
6. [IF] 最新的雛形是以前的輪的：
   - [COPY] `specs/plans/{{latest_ui_round}}/ui/` 到 `specs/plans/{{round}}/ui/`
7. [IF] 這一輪已經有雛形，剛複製過來的也算：
   - [EDIT] `specs/plans/{{round}}/ui/`：和驗收 Gherkin 對不上的畫面，和附上的、`tasks.md` 寫的每一件
8. [IF] 從來沒有雛形：
   - [LOAD] `templates/page.html`、`templates/style.css`、`templates/data.js`
   - [WRITE] `specs/plans/{{round}}/ui/`：照範本畫每一個畫面
9. [CHECK] 雛形：對照每一個故事和每一條規定
10. [SHOW] 回報：照規定寫
11. [END]

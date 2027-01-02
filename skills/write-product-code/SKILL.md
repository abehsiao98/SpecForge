---
name: write-product-code
description: 寫產品的程式，一次只接上新的設計、做一個 feature 或改一個畫面，做到測試通過。別的 skill 叫它時使用。不用於寫測試和改規格。
user-invocable: false
context: fork
background: false
---

# SOP

## Phase 1 看要做什麼

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/report.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/checks.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/code.md`
2. [READ] `specs/plans/{{round}}/tasks.md`：這次要做的那一行，和底下還沒打勾的每一件
3. [READ] `specs/truth/techstack.md`：那一端用什麼技術
4. [IF] 有 `.claude/constitution/`：
   - [LOAD] `.claude/constitution/`：每一份專案規範
5. [CHOOSE] 那一行是什麼：
   - 接上資料模型和契約：[GOTO]「接上資料模型和契約」
   - 一個 feature：[GOTO]「做一個 feature」
   - 一個畫面：[GOTO]「照雛形改畫面」

## Phase 2 接上資料模型和契約

1. [LOAD] `rules/new-design.md`
2. [READ] `specs/truth/data/data-model.dbml`：每一張資料表
3. [RUN] `git diff {{start_commit}} -- specs/truth/data specs/truth/contracts`
4. [FIND] 現有的程式：資料表的程式放在哪裡，哪些地方用到改掉和刪掉的欄位和 API
5. [EDIT] `{{table_code}}`：和資料模型不一樣的每一處，還沒有的就新增
6. [EDIT] `{{affected_code}}`：因為欄位和 API 改了而編譯不過的每一處，和 `tasks.md` 的錯誤訊息說的地方
7. [IF] 有還沒產生 migration 的改變：
   - [RUN] `just migration {{name}}`
8. [IF] 改變會影響舊資料，或 `tasks.md` 寫了 migration 套用失敗：
   - [EDIT] `{{migration}}`：照 `tasks.md` 裡使用者決定的處理舊資料
9. [RUN] `{{end_check_commands}}`
10. [RUN] `{{feature_test_command}}`
11. [CHECK] 改過的程式和 migration：對照資料模型的每一行、每一條規定，和檢查列出的每一個問題
12. [SHOW] 回報：照規定寫
13. [END]

## Phase 3 做一個 feature

1. [LOAD] `rules/product-code.md`
2. [RUN] `git diff {{start_commit}} -- specs/truth/features`
3. [FIND] 現有的程式：這個 feature 做到哪裡，會動到哪些檔案
4. [IF] 已經寫過這個 feature 的程式：
   - [RUN] `{{feature_test_command}}`
5. [IF] 跑過測試而且每一題都過了，沒有刪掉的規則，那一行底下也沒有要做的：
   - [SHOW] 回報：照規定寫
   - [END]
6. [READ] `specs/truth/features/`：這個 feature 審過的和 AI 加的例子，和它們在 `bindings.yaml` 的綁定
7. [READ] `specs/truth/data/`、`specs/truth/contracts/`：這個 feature 用到的資料表和 API
8. [IF] 這個 feature 有畫面：
   - [LOAD] `rules/screens.md`
   - [READ] 最新的雛形：這個 feature 的那一頁和樣式
9. [FIND] 產品還沒做到的：每一題要的是哪一件事
10. [FIND] 現成的做法：`.claude/rules/` 那一端列的，和專案裡已經有的元件和函式，這個 feature 用得到哪幾個
11. [EDIT] `{{product_code}}`：讓紅的變綠，刪掉的規則連程式一起刪
12. [RUN] `{{feature_test_command}}`
13. [CHECK] 產品的程式：對照還紅的每一題
14. [CHECK] 產品的程式：對照 `.claude/rules/`、找到的現成做法和每一條規定
15. [RUN] `{{end_check_commands}}`
16. [RUN] `{{feature_test_command}}`
17. [CHECK] 產品的程式：對照檢查和測試列出的每一個問題
18. [SHOW] 回報：照規定寫
19. [END]

## Phase 4 照雛形改畫面

1. [LOAD] `rules/screens.md`
2. [READ] 最新的雛形：那一個畫面和樣式
3. [FIND] 那一個畫面：程式放在哪裡，有哪幾個 feature 會打開它
4. [IF] 沒有這幾個 feature 的測試照片，或照片比畫面的程式舊：
   - [RUN] `{{feature_test_command}}`
5. [RUN] `{{screenshot_command}}`
6. [FIND] 和雛形不一樣的地方：雛形的照片和測試拍的每一張比
7. [IF] 沒有不一樣的地方，那一行底下也沒有別的要改的：
   - [DELETE] `skill-temp/write-product-code/`
   - [SHOW] 回報：照規定寫
   - [END]
8. [EDIT] `{{screen_code}}`：不一樣的每一處，和那一行底下要改的每一件
9. [RUN] `{{end_check_commands}}`
10. [RUN] `{{feature_test_command}}`
11. [CHECK] 畫面：對照雛形、每一條規定、檢查和測試列出的每一個問題
12. [DELETE] `skill-temp/write-product-code/`
13. [SHOW] 回報：照規定寫
14. [END]

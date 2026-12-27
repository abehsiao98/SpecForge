---
name: build
description: 把審過的規格和雛形做成測試全部通過的成品，做到一半的接著做完，成品不對也由它找出原因和修好。使用者說可以開始做、接著做，或說到、問到做好的東西哪裡不對、怪怪的、跳出錯誤訊息時使用，先用它再查程式。不用於新功能、改需求，和審過但後來不想要的，那是 specify。
---

# SOP

對話壓縮過之後：從第一個 Phase 重新開始，使用者回答過的不再問

## Phase 1 看現況

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/ask.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/checks.md`
2. [IF] 沒有 `specs/truth/techstack.md`：
   - [SHOW] 接下來怎麼做：這個專案還沒建立，先用 `/specforge:init`
   - [END]
3. [IF] 有 `.claude/constitution/`：
   - [LOAD] `.claude/constitution/`：每一份專案規範
4. [FIND] 這次的 `{{round}}`：`tasks.md` 還沒全部打勾的那一輪，沒有就是編號最大的
5. [IF] 還沒有任何一輪，或使用者只說了新功能或要改需求：
   - [GOTO]「先談規格」
6. [READ] `specs/plans/{{round}}/`：驗收 Gherkin 和 `tasks.md`
7. [IF] 使用者說成品不對或怪怪的，而 `tasks.md` 沒有正在修的同一件：
   - [GOTO]「找出哪裡不對」
8. [RUN] `git status --short specs/plans/{{round}}`
9. [IF] 還沒做完，而且有打勾的 feature：
   - [LOAD] `rules/tasks.md`
   - [RUN] `{{feature_test_command}}`
   - [EDIT] `specs/plans/{{round}}/tasks.md`：有沒過的，照「改回沒打勾」的規定
10. [CHOOSE] 這一輪做到哪裡：
   - 還沒做完（沒有 `tasks.md`、有還沒打勾的，或剛才有列出檔案）：[GOTO]「準備」
   - 做完了（全部打勾，也存進 commit 了）：[GOTO]「回報完成」

## Phase 2 準備

1. [LOAD] `rules/tasks.md`、`templates/tasks.md`
2. [FIND] 還沒審完的地方：這一輪的驗收 Gherkin 裡「待確認：」的註解
3. [IF] 有還沒審完的、沒有驗收 Gherkin，或畫面會變但這一輪沒有雛形：
   - [GOTO]「先談規格」
4. [RUN] `git add specs/plans/{{round}}`
5. [RUN] `git status --short specs/plans/{{round}}`
6. [IF] 列出的有驗收 Gherkin 或雛形：
   - [RUN] `git commit --message "docs: {{round}} 審過的規格" -- specs/plans/{{round}}`
7. [IF] 還沒有 `tasks.md`：
   - [FIND] 這一輪的雛形改到哪些畫面：和上一份雛形比
   - [WRITE] `specs/plans/{{round}}/tasks.md`：照範本和「第一次寫」的規定
8. [RUN] `git diff {{start_commit}} HEAD -- specs/plans/{{round}}/acceptance specs/plans/{{round}}/ui`
9. [IF] 有列出改變：
   - [EDIT] `specs/plans/{{round}}/tasks.md`：照「改回沒打勾」的規定，寫改了什麼
10. [CHECK] `tasks.md`：對照每一條規定
11. [GOTO]「做下一行」

## Phase 3 做下一行

1. [LOAD] `rules/tasks.md`、`templates/tasks.md`
2. [READ] `specs/plans/{{round}}/tasks.md`：第一行還沒打勾的
3. [CHOOSE] 那一行是什麼：
   - 資料模型：[CALL] `specforge:design-data`
   - API 契約：[CALL] `specforge:design-api`
   - 確認結構變更：[GOTO]「確認結構變更」
   - Gherkin 和 DSL：[CALL] `specforge:write-interface-gherkin`
   - 一端的測試：[CALL] `specforge:write-tests`
   - 審一端的測試：[CALL] `specforge:review-tests`
   - 接上資料模型和契約、feature 或畫面：[CALL] `specforge:write-code`
   - 全部檢查和 commit，或每一行都打勾了：[GOTO]「全部檢查和 commit」
4. [IF] 那一行是資料模型、API 契約或 Gherkin 和 DSL：
   - [RUN] `git add --intent-to-add specs/truth`
   - [RUN] `git diff --name-status {{start_commit}} -- specs/truth`
   - [EDIT] `specs/plans/{{round}}/tasks.md`：照「設計改過之後」的規定，加上列出的檔案要有的行
5. [EDIT] `specs/plans/{{round}}/tasks.md`：照「怎麼寫」的規定，做好的打勾，AI 選的做法寫進「要告訴使用者的」
6. [IF] 回報說沒做完、有「要別人改的」，或打勾的 feature 有紅題：
   - [GOTO]「處理要改的」
7. [GOTO]「做下一行」

## Phase 4 確認結構變更

1. [LOAD] `rules/tasks.md`、`rules/structure-change.md`
2. [RUN] `git diff {{start_commit}} -- specs/truth/data specs/truth/contracts`
3. [IF] 有要確認、那一行底下還沒寫使用者同意的：
   - [CONFIRM] 結構變更：照規定寫
   - [EDIT] `specs/plans/{{round}}/tasks.md`：使用者同意的每一個，和舊資料怎麼處理，寫在那一行底下
4. [IF] 有使用者要改的，或使用者決定了驗收 Gherkin 沒寫的事：
   - [GOTO]「處理要改的」
5. [EDIT] `specs/plans/{{round}}/tasks.md`：打勾
6. [GOTO]「做下一行」

## Phase 5 處理要改的

1. [LOAD] `rules/tasks.md`、`templates/tasks.md`
2. [EDIT] `specs/plans/{{round}}/tasks.md`：照「改回沒打勾」的規定
3. [IF] 有一件已經是第 4 次以上，或要使用者處理：
   - [ASK] 那幾件：試過什麼、卡在哪裡，要使用者決定或做什麼
   - [EDIT] `specs/plans/{{round}}/tasks.md`：使用者的答案寫在那一件後面
4. [IF] 要改的是需求、雛形或技術：
   - [CALL] `specforge:specify`：修訂 `specs/plans/{{round}}/`，附上每一個問題
   - [EDIT] `specs/plans/{{round}}/tasks.md`：使用者決定了、但驗收 Gherkin 沒寫到的，寫在要做的那一行底下
5. [IF] 使用者選先停下來加進缺的技術：
   - [END]
6. [GOTO]「準備」

## Phase 6 找出哪裡不對

1. [LOAD] `rules/wrong-product.md`
2. [IF] 使用者沒說清楚哪裡不對：
   - [ASK] 哪裡不對：在哪一個畫面、做了什麼、看到什麼，應該是什麼
3. [IF] 成品打不開：
   - [RUN] `just dev`
4. [FIND] 審過的怎麼寫：找 `specs/truth/features/`、每一輪的 `acceptance/`，和最新的雛形
5. [SHOW] 每一件是哪一種：附上審過的那一句，和接下來怎麼做
6. [CHOOSE] 接下來做什麼：
   - 有要改成品的：[GOTO]「記下要修的」
   - 有要改需求的：[GOTO]「先談規格」
   - 有還沒做到的：[GOTO]「準備」
   - 都沒有：[END]

## Phase 7 記下要修的

1. [LOAD] `rules/tasks.md`、`rules/wrong-product.md`、`templates/tasks.md`
2. [FIND] 這次的 `{{round}}`：編號最大、有 `tasks.md` 的那一輪
3. [READ] `specs/plans/{{round}}/`：驗收 Gherkin 和 `tasks.md`
4. [EDIT] `specs/plans/{{round}}/tasks.md`：照「怎麼寫進 `tasks.md`」的規定
5. [CHECK] `tasks.md`：對照每一條規定
6. [GOTO]「準備」

## Phase 8 全部檢查和 commit

1. [LOAD] `rules/commit.md`
2. [RUN] `just check`
3. [IF] 有沒過的：
   - [GOTO]「處理要改的」
4. [RUN] `git status --short --untracked-files=all`
5. [IF] 列出的有這一輪的驗收 Gherkin 或雛形：
   - [GOTO]「準備」
6. [CHECK] 列出的檔案：對照每一條規定
7. [EDIT] `specs/plans/{{round}}/tasks.md`：最後一行打勾，不是這一輪改的檔案寫進「要告訴使用者的」
8. [RUN] `git add --all`
9. [RUN] `git commit --message "{{message}}"`
10. [GOTO]「回報完成」

## Phase 9 回報完成

1. [LOAD] `rules/output.md`
2. [READ] `specs/plans/{{round}}/`：驗收 Gherkin 和 `tasks.md`
3. [FIND] 還沒做的一輪：編號比 `{{round}}` 大的
4. [RUN] `git diff {{start_commit}} HEAD -- specs/truth/data specs/truth/contracts`
5. [RUN] `just audit`
6. [RUN] `just migration-report {{start_commit}}`
7. [CHECK] 完成報告：對照每一條規定
8. [SHOW] 完成報告：照規定寫
9. [END]

## Phase 10 先談規格

1. [CALL] `specforge:specify`：附上使用者說的每一件，和查到的審過的那一句
2. [CHOOSE] 規格談得怎麼樣：
   - 使用者審好了：[SHOW] 接下來怎麼做：開新對話用 `/build`，就會照審好的做
   - 還沒審好：[END]
3. [END]

---
name: build-product
description: 把審過的規格和雛形做成測試全部通過的成品，做到一半的接著做完，成品不對也由它找出原因和修好。使用者說可以開始做、接著做，或說到、問到做好的東西哪裡不對、怪怪的、跳出錯誤訊息時使用，先用它再查程式。不用於新功能、改需求，和審過但後來不想要的，那是 discuss-requirements。
---

# SOP

對話壓縮過之後：摘要不算讀過檔案，從第一個 Phase 重新開始，使用者回答過的不再問

## Phase 1 看現況

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`
2. [IF] 沒有 `specs/truth/techstack.md`：
   - [SHOW] 接下來怎麼做：這個專案還沒建立，先用 `/new-project`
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
   - [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/checks.md`
   - [RUN] `{{feature_test_command}}`
10. [IF] 打勾的 feature 有沒過的：
   - [GOTO]「處理要改的」
11. [CHOOSE] 這一輪做到哪裡：
   - 還沒做完（沒有 `tasks.md`、有還沒打勾的，或剛才有列出檔案）：[GOTO]「準備」
   - 做完了（全部打勾，也存進 commit 了）：[GOTO]「回報完成」

## Phase 2 準備

1. [FIND] 還沒審完的地方：這一輪的驗收 Gherkin 裡「待確認：」的註解
2. [IF] 有還沒審完的、沒有驗收 Gherkin，或驗收 Gherkin 會改到畫面但這一輪沒有雛形：
   - [GOTO]「先談規格」
3. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" start {{round}}`
4. [IF] 腳本說這個專案放在別的 git repo 裡：
   - [SHOW] 接下來怎麼做：照腳本說的搬出去
   - [END]
5. [IF] 腳本說驗收 Gherkin 併不進去：
   - [CALL] `specforge:discuss-requirements`：修訂 `specs/plans/{{round}}/`，附上腳本列出的每一個
   - [GOTO]「準備」
6. [IF] 腳本說要先找出雛形改到哪些畫面：
   - [LOAD] `rules/tasks.md`
   - [FIND] 改到哪些畫面：照腳本說的那一份比
   - [CHECK] 找到的畫面：對照規定
   - [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" start {{round}} "{{page}}"`
7. [GOTO]「做下一行」

## Phase 3 做下一行

1. [LOAD] `rules/tasks.md`
2. [CHOOSE] 腳本印出來接著要做什麼：
   - 驗收 Gherkin 或雛形改了：[GOTO]「準備」
   - 叫一個 skill：[CALL] `{{next_skill}}`：附上腳本印出來的那一句，使用者說先不要動手的也照叫，把這句話一起附上
   - 問沒寫到的事：[GOTO]「問沒寫到的事」
   - 確認結構變更：[GOTO]「確認結構變更」
   - 一端的先紅：[GOTO]「先紅」
   - 全部檢查和 commit，或每一行都打勾了：[GOTO]「全部檢查和 commit」
3. [IF] 回報有「AI 選的做法」、和別的 feature 重複的程式，或突變測試沒跑完、補不好的，或改了雛形、修好了成品：
   - [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" note {{round}} "要告訴使用者的" <<'END'`
4. [IF] 回報有「要問使用者的」：
   - [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" redo {{round}} "問沒寫到的事" <<'END'`
5. [IF] 回報說沒做完、有「要別人改的」，或打勾的 feature 有紅題：
   - [GOTO]「處理要改的」
6. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" done {{round}} "{{line}}"`
7. [IF] 腳本說要先排好 feature 的先後：
   - [FIND] 哪一個要等哪一個：看 `specs/truth/features/` 裡那幾個 feature 的每一個 `When`
   - [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" done {{round}} "{{line}}" "{{feature}}"`
8. [GOTO]「做下一行」

## Phase 4 先紅

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/checks.md`、`rules/tasks.md`
2. [RUN] `just accept-red {{end}} {{since}}`
3. [CHECK] 每一個例子紅的原因：對照指令列出的每一個，要是產品還沒做到
4. [IF] 有沒過的：
   - [GOTO]「處理要改的」
5. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" done {{round}} "{{end}} 先紅"`
6. [GOTO]「做下一行」

## Phase 5 問沒寫到的事

1. [LOAD] `rules/tasks.md`
2. [IF] 那一行底下有使用者還沒回答的題目：
   - [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/ask.md`
   - [ASK] 還沒回答的每一題：照規定問，題數不限，全部寫在同一則
   - [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" note {{round}} "問沒寫到的事" <<'END'`
3. [CALL] `specforge:discuss-requirements`：修訂 `specs/plans/{{round}}/`，附上每一題和使用者選的，寫明之後會一起確認
4. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" done {{round}} "問沒寫到的事"`
5. [GOTO]「準備」

## Phase 6 確認結構變更

1. [LOAD] `rules/tasks.md`、`rules/structure-change.md`
2. [RUN] `git diff {{start_commit}} -- specs/truth/data specs/truth/contracts`
3. [IF] 有要確認、那一行底下還沒寫使用者同意的：
   - [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/ask.md`
   - [CONFIRM] 要確認的每一件：照規定寫
   - [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" note {{round}} "確認結構變更" <<'END'`
4. [IF] 有使用者要改的：
   - [GOTO]「處理要改的」
5. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" done {{round}} "確認結構變更"`
6. [GOTO]「做下一行」

## Phase 7 處理要改的

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`rules/tasks.md`
2. [IF] 要改的是 `tasks.md` 的某幾行：
   - [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" redo {{round}} "{{line}}" <<'END'`
3. [IF] 有一件已經是第 4 次以上，或要使用者處理：
   - [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/ask.md`
   - [ASK] 那幾件：試過什麼、卡在哪裡，要使用者選什麼或做什麼
   - [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" note {{round}} "{{line}}" <<'END'`
4. [IF] 要改的是需求、技術，或驗收 Gherkin 沒寫到的雛形：
   - [CALL] `specforge:discuss-requirements`：修訂 `specs/plans/{{round}}/`，附上每一個問題，使用者選過的附上選了什麼，還沒選的由它問
5. [IF] 使用者選先停下來加進缺的技術：
   - [END]
6. [IF] 回報說那一行做完了，要改的都在別行：
   - [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" done {{round}} "{{line}}"`
7. [GOTO]「準備」

## Phase 8 找出哪裡不對

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`rules/wrong-product.md`
2. [IF] 使用者沒說清楚哪裡不對：
   - [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/ask.md`
   - [ASK] 哪裡不對：在哪一個畫面、做了什麼、看到什麼，應該是什麼
3. [IF] 成品打不開：
   - [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/checks.md`
   - [RUN] `just dev`
4. [FIND] 審過的怎麼寫：找 `specs/truth/features/`、每一輪的 `acceptance/`，和最新的雛形
5. [SHOW] 每一件是哪一種：附上審過的那一句，和接下來怎麼做
6. [CHOOSE] 接下來做什麼：
   - 有要改成品的：[GOTO]「記下要修的」
   - 有要改需求的：[GOTO]「先談規格」
   - 有還沒做到的：[GOTO]「準備」
   - 都沒有：[END]

## Phase 9 記下要修的

1. [LOAD] `rules/tasks.md`、`rules/wrong-product.md`
2. [FIND] 這次的 `{{round}}`：編號最大、有 `tasks.md` 的那一輪
3. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" redo {{round}} "{{line}}" <<'END'`
4. [IF] 使用者也說了要改需求的：
   - [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" note {{round}} "要告訴使用者的" <<'END'`
5. [CHECK] `specs/plans/{{round}}/tasks.md`：對照使用者說的每一件
6. [GOTO]「準備」

## Phase 10 全部檢查和 commit

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/checks.md`、`rules/tasks.md`、`rules/commit.md`
2. [RUN] `just check`
3. [IF] 有沒過的：
   - [GOTO]「處理要改的」
4. [RUN] `git status --short --untracked-files=all`
5. [IF] 列出的有這一輪的驗收 Gherkin 或雛形：
   - [GOTO]「準備」
6. [CHECK] 列出的檔案：對照每一條規定
7. [IF] 有不是這一輪改的檔案：
   - [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" note {{round}} "要告訴使用者的" <<'END'`
8. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/tasks.ts" done {{round}} "全部檢查和 commit"`
9. [RUN] `git add --all`
10. [RUN] `git commit --message "{{message}}"`
11. [GOTO]「回報完成」

## Phase 11 回報完成

1. [LOAD] `rules/output.md`
2. [READ] `specs/plans/{{round}}/`：驗收 Gherkin 和 `tasks.md`
3. [FIND] 還沒做的一輪：編號比 `{{round}}` 大的
4. [RUN] `git diff {{start_commit}} HEAD -- specs/truth/data specs/truth/contracts`
5. [RUN] `just audit`
6. [RUN] `just migration-report {{start_commit}}`
7. [CHECK] 完成報告：對照每一條規定
8. [SHOW] 完成報告：照規定寫
9. [END]

## Phase 12 先談規格

1. [CALL] `specforge:discuss-requirements`：附上使用者說的每一件，和查到的審過的那一句
2. [CHOOSE] 規格談得怎麼樣：
   - 使用者審好了：[SHOW] 接下來怎麼做：開新對話用 `/build-product`，就會照審好的做
   - 還沒審好：[END]
3. [END]

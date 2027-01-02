---
name: upgrade-stacks
description: 更新 SpecForge 的 stacks/ 用的技術和版本，或加入現在沒有的技術，每一項由使用者決定，改完實際建立專案驗過。維護者想更新版本、換技術，或 /discuss-requirements 說缺了某個技術時使用。不用於已經建好的專案，也不用於新增一整個 stack，那是照 docs/adding-a-stack.md 做。
disable-model-invocation: true
---

# SOP

對話壓縮過之後：摘要不算讀過檔案，從第一個 Phase 重新開始，使用者回答過的不再問

## Phase 1 判斷要做什麼

1. [LOAD] `rules/shared/constitution.md`
2. [IF] 有 `skill-temp/upgrade-stacks/decisions.md`：
   - [READ] `skill-temp/upgrade-stacks/decisions.md`：使用者決定過的每一項
3. [CHOOSE] 這次要做什麼：
   - 接著做（有那一份檔案，使用者也沒說要做別的）：[GOTO]「修改」
   - 只說了要加入、換掉或更新哪一個：[GOTO]「提案」
   - 看有沒有新版：[GOTO]「盤點」

## Phase 2 盤點

1. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/upgrade-inventory.ts"`
2. [FIND] 映像和電腦要裝的工具：腳本列出的每一個，查官方的發行頁，有沒有新版、還有沒有在維護那一版
3. [FIND] 為了補漏洞指定的版本：腳本列出的每一個，還需不需要、有沒有新版
4. [CHOOSE] 有沒有要使用者決定的：
   - 有新版、不再更新或不再維護的，使用者還說了要加入或換掉哪一個，或有還沒做完的決定：[GOTO]「提案」
   - 都沒有：[GOTO]「回報」

## Phase 3 提案

1. [LOAD] `rules/proposal.md`
2. [RUN] `node "${CLAUDE_SKILL_DIR}/../../../skills/new-project/scripts/new-project.ts" probe`
3. [IF] 印出來的 `tools` 有 `ok` 是 `false` 的：
   - [ASK] 缺的工具：請使用者裝好或打開，附上要哪一版和怎麼安裝
4. [IF] 要加入新的技術，而使用者還沒說什麼時候用、給誰用：
   - [ASK] 新的技術：什麼時候用、給誰用，例如下單後寄通知給客人
5. [READ] `docs/plan.md`、`docs/feedback.md`：在等更新的每一件
6. [FIND] 還沒決定的每一項，小更新除外：查官方的公告和文件，和 `stacks/` 裡寫的限制
7. [ASK] 還沒決定的每一項：照規定寫
8. [WRITE] `skill-temp/upgrade-stacks/decisions.md`：以前決定的和這次決定的每一項，照規定寫
9. [IF] 使用者想再看別的做法：
   - [GOTO]「提案」
10. [CHOOSE] 使用者決定了什麼：
   - 全部沿用：[GOTO]「回報」
   - 有要改的：[GOTO]「修改」

## Phase 4 修改

1. [LOAD] `rules/change.md`
2. [READ] `docs/adding-a-stack.md`：每個檔案放什麼，和合格條件
3. [FIND] 要改的每一項怎麼升級、怎麼用，小更新除外：用 Context7 查官方的說明
4. [EDIT] `stacks/`、`scripts/`、`skills/new-project/tests/`：使用者決定要改、還沒標「改好了」的每一項
5. [CHECK] 改到的每一個檔案：對照每一條規定和合格條件
6. [GOTO]「驗證」

## Phase 5 驗證

1. [LOAD] `rules/verify.md`
2. [RUN] `node --test "{scripts,{stacks,skills,.claude/skills}/**/tests}/*.test.ts"`
3. [CHECK] 改到的每一個檔案：對照靜態檢查列出的每一個問題
4. [RUN] `node "${CLAUDE_SKILL_DIR}/../../../scripts/real-run.ts"`：在背景執行，等它自己結束
5. [CHECK] 改到的每一個檔案：對照實機列出的每一個問題
6. [IF] 有骨架沒用到的套件換了版本，或是新加的：
   - [CHECK] 那個套件：對照規定，實際用過一次
7. [RUN] `just audit`：在實機建出來的每一個專案跑
8. [GOTO]「回報」

## Phase 6 回報

1. [LOAD] `rules/output.md`
2. [IF] 有改東西，而且靜態檢查和實機都過了，或使用者說照樣推上去：
   - [EDIT] `docs/`：這次影響到的、還在等什麼的，和 `docs/plan.md`、`docs/feedback.md` 裡做完的
   - [RUN] `git add {{changed_files}} && git commit --message "{{message}}" && git push`：只放這次改到的檔案
3. [CHECK] 回報：對照每一條規定
4. [SHOW] 回報：照規定寫
5. [IF] 沒有要改的，或改的已經推上去了：
   - [DELETE] `skill-temp/upgrade-stacks/`
6. [END]

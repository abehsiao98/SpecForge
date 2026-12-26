---
name: specify
description: 把使用者說的需求整理成驗收 Gherkin，有畫面時加做點得動的雛形，一次交給使用者審。使用者要做新功能、改需求，或改剛審過的內容時使用。不用於寫程式、跑測試和修成品的問題，那是 build。
---

# SOP

對話壓縮過之後：讀過的規定已經不在了，先重讀第一個 Phase 和目前這個 Phase [LOAD] 的檔案，再接著做

## Phase 1 看現況

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/ask.md`
2. [IF] 沒有 `specs/truth/techstack.md`：
   - [SHOW] 接下來怎麼做：這個專案還沒建立，先用 `/specforge:init`
   - [END]
3. [READ] `specs/truth/techstack.md`：這個專案有哪些技術
4. [IF] 有 `.claude/constitution/`：
   - [READ] `.claude/constitution/`：每一份專案規範
5. [CHOOSE] 這次做的是哪一輪：
   - 接著改最新的一輪（還沒有 `tasks.md`，或還有沒打勾的）：[READ] `specs/plans/{{round}}/acceptance/`
   - 新的一輪（沒有舊的，或 `tasks.md` 全部打勾）：[FIND] 以前的輪寫「留到下一輪」、到現在還沒做的故事
6. [IF] 接著改，而使用者還沒說要改什麼：
   - [ASK] 要改的地方：列出這一輪的每一個故事
7. [IF] 新的一輪，而使用者還沒說要做什麼：
   - [ASK] 需求：給誰用、這一版做什麼和不做什麼、具體例子和限制，附上留到下一輪的故事
8. [GOTO]「問清楚需求」

## Phase 2 問清楚需求

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/decide.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/ask.md`
2. [FIND] 這次會碰到的舊功能：找 `specs/truth/`、以前的輪的 `acceptance/` 和最新的雛形
3. [IF] 使用者說做好的產品有問題，而審過的規則或雛形已經寫了該怎樣：
   - [SHOW] 那幾件：需求不用改，直接用 `/build` 說哪裡不對
4. [IF] 使用者只說了那幾件：
   - [END]
5. [IF] 故事比一輪的上限多，而使用者還沒選過：
   - [ASK] 這一輪先做哪幾個：列出每一個故事
6. [CHECK] 這一輪的每一個故事：對照「誰決定的規定」的每一條，找出缺的技術和 [UNDECIDED]
7. [IF] 有缺的技術、[UNDECIDED]，或這一輪的檔案裡有「待確認：」的註解：
   - [ASK] 缺的技術、[UNDECIDED] 和「待確認：」的註解：每一件要怎麼決定
8. [IF] 使用者選先停下來加進缺的技術：
   - [SHOW] 接下來怎麼做：到 SpecForge 的資料夾用 `/upgrade-stacks` 加進缺的技術
   - [SHOW] 加好之後怎麼做：用 `/specforge:init` 建新的專案，現在這個專案不會跟著更新
   - [END]
9. [IF] 還有沒答案的：
   - [GOTO]「問清楚需求」
10. [GOTO]「產生這一輪的文件」

## Phase 3 產生這一輪的文件

1. [CALL] `specforge:write-acceptance-gherkin`：寫 `specs/plans/{{round}}/` 的驗收 Gherkin
2. [IF] 驗收 Gherkin 裡有「待確認：」的註解：
   - [GOTO]「問清楚需求」
3. [IF] 使用者在畫面上看到的或做得到的會變，或這一輪已經有雛形：
   - [CALL] `specforge:draw-prototype`：畫 `specs/plans/{{round}}/` 的雛形
   - [CHECK] 驗收 Gherkin：對照雛形裡每一個會影響結果的做法
4. [IF] 雛形裡有「待確認：」的註解：
   - [GOTO]「問清楚需求」
5. [GOTO]「交給使用者審」

## Phase 4 交給使用者審

1. [LOAD] `rules/output.md`
2. [CHECK] 審查摘要：對照每一條規定
3. [SHOW] 審查摘要：照規定寫
4. [ASK] 審查結果：可以了，還是要改哪裡
5. [IF] 使用者要改：
   - [GOTO]「問清楚需求」
6. [END]

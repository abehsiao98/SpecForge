---
name: discuss-requirements
description: 把使用者說的需求整理成驗收 Gherkin，有畫面時加做點得動的雛形，一次交給使用者審。使用者要做新功能、改需求，或改剛審過的內容時使用。不用於寫程式、跑測試和修成品的問題，那是 build-product。
---

# SOP

對話壓縮過之後：摘要不算讀過檔案，從第一個 Phase 重新開始，使用者回答過的不再問

## Phase 1 看現況

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/constitution.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/places.md`、`${CLAUDE_PLUGIN_ROOT}/shared-rules/ask.md`
2. [IF] 沒有 `specs/truth/techstack.md`：
   - [SHOW] 接下來怎麼做：這個專案還沒建立，先用 `/new-project`
   - [END]
3. [READ] `specs/truth/techstack.md`：這個專案有哪些技術
4. [IF] 有 `.claude/constitution/`：
   - [LOAD] `.claude/constitution/`：每一份專案規範
5. [CHOOSE] 這次做的是哪一輪：
   - 新的一輪（沒有舊的，或 `tasks.md` 全部打勾）：[FIND] 以前的輪寫「留到下一輪」、到現在還沒做的故事
   - 接著做最新的一輪（還沒有 `tasks.md`，或還有沒打勾的）：[READ] `specs/plans/{{round}}/acceptance/`
6. [CHOOSE] 使用者這次說了什麼：
   - 說了要做或要改的，或有附上的問題：[GOTO]「決定這一輪做什麼」
   - 沒說，接著做最新的一輪：[GOTO]「問清楚」
   - 沒說，新的一輪：[ASK] 需求：給誰用、這一版做什麼和不做什麼、具體例子和限制，附上留到下一輪的故事
7. [GOTO]「決定這一輪做什麼」

## Phase 2 決定這一輪做什麼

1. [IF] 故事比一輪的上限多，而使用者還沒選過：
   - [ASK] 這一輪先做哪幾個：列出每一個故事
2. [IF] 這一輪的故事要用 `techstack.md` 沒有的技術，而使用者還沒決定：
   - [ASK] 缺的技術：改成用現有的做，還是先停下來加進去
3. [IF] 使用者選先停下來加進缺的技術：
   - [SHOW] 接下來怎麼做：到 SpecForge 的資料夾用 `/upgrade-stacks` 加進缺的技術
   - [SHOW] 加好之後怎麼做：用 `/new-project` 建新的專案，現在這個專案不會跟著更新
   - [END]
4. [GOTO]「寫驗收 Gherkin」

## Phase 3 寫驗收 Gherkin

1. [LOAD] `rules/handover.md`
2. [IF] 使用者說的、回答的或附上的問題，還有沒寫進驗收 Gherkin 的，或使用者要再找一次：
   - [CALL] `specforge:write-acceptance-rules`：寫 `specs/plans/{{round}}/` 的驗收 Gherkin，附上還沒寫的每一件
3. [IF] 有不用改需求的（回報說以前的輪已經寫了，或使用者說成品不對而這一輪早就寫了）：
   - [SHOW] 不用改需求的每一件：直接用 `/build-product` 說哪裡不對
4. [FIND] 還沒回答的題目：找 `specs/plans/{{round}}/acceptance/` 裡的「待確認：」
5. [CHOOSE] 接下來做什麼：
   - 使用者說的全部都不用改需求：[END]
   - 有還沒回答的題目：[GOTO]「問清楚」
   - 還沒有 `ui/` 和 `tasks.md`，使用者也沒說「這樣就好」或「其他你決定」：[GOTO]「問清楚」
   - 都回答了：[GOTO]「畫雛形」

## Phase 4 問清楚

1. [LOAD] `${CLAUDE_PLUGIN_ROOT}/shared-rules/ask.md`、`rules/when-to-stop.md`
2. [FIND] 已經定的和還可以問的：找 `specs/plans/{{round}}/acceptance/` 裡的「Rule:」、「不做：」和「待確認：」
3. [IF] 這一輪還沒有 `tasks.md`，這次對話也還沒給過審查摘要：
   - [SHOW] 已經定的：照規定列出
4. [ASK] 還要問哪幾題：照規定列出
5. [IF] 使用者選了要問的題目：
   - [ASK] 選的題目：每一題要怎麼決定
6. [GOTO]「決定這一輪做什麼」

## Phase 5 畫雛形

1. [LOAD] `rules/handover.md`
2. [IF] 使用者在畫面上看到的或做得到的會變，或這一輪已經有雛形：
   - [CALL] `specforge:draw-prototype`：畫 `specs/plans/{{round}}/` 的雛形，附上說到雛形的問題
3. [IF] 回報說驗收 Gherkin 要改，或有「要問使用者的」：
   - [CALL] `specforge:write-acceptance-rules`：改 `specs/plans/{{round}}/` 的驗收 Gherkin，附上回報的每一件
4. [FIND] 還沒回答的題目：找 `specs/plans/{{round}}/acceptance/` 裡的「待確認：」
5. [CHOOSE] 接下來做什麼：
   - 有還沒回答的題目：[GOTO]「問清楚」
   - 都回答了：[GOTO]「交給使用者審」

## Phase 6 交給使用者審

1. [LOAD] `rules/handover.md`、`rules/output.md`
2. [RUN] `node "${CLAUDE_PLUGIN_ROOT}/skills/build-product/scripts/merge.ts" try {{round}}`
3. [IF] 腳本列出對不上的標題：
   - [CALL] `specforge:write-acceptance-rules`：改 `specs/plans/{{round}}/` 的驗收 Gherkin，附上腳本列出的每一個
   - [GOTO]「交給使用者審」
4. [READ] `specs/plans/{{round}}/acceptance/`：每一份驗收 Gherkin
5. [CHECK] 審查摘要：對照每一條規定
6. [SHOW] 審查摘要：照規定寫，附上腳本列出新增、改掉和刪掉的規則
7. [IF] 叫這個 skill 時寫明之後會一起確認：
   - [END]
8. [ASK] 審查結果：可以了，還是要改哪裡
9. [IF] 使用者要改：
   - [GOTO]「決定這一輪做什麼」
10. [END]

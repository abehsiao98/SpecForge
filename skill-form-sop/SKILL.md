---
name: skill-form-sop
description: 建立、修改或重構 skill，寫成固定格式的 SOP，也能把好幾個 skill 一起重新拆分。使用者要寫、改、整理、合併、拆分或重構任何 skill，或說某個 skill 以後要怎麼做時使用，只改一行也要用。不用於只供查詢、不用做出東西的 skill。
---

# SOP

對話壓縮過之後：摘要不算讀過檔案，從第一個 Phase 重新開始，使用者回答過的不再問

## Phase 1 判斷任務

1. [LOAD] `rules/shared/constitution.md`、`rules/nouns.md`
2. [FIND] 還沒做完的工作：找 `skill-temp/`
3. [IF] 這次要做的 skill 有還沒做完的檔案：
   - [READ] `skill-temp/{{job_name}}/`：每一個檔案
4. [IF] 那些檔案是以前的對話留下的：
   - [ASK] 以前留下的檔案：接著做、照備份重來，還是重新備份
5. [IF] 以前留下的檔案，使用者不要接著做：
   - [DELETE] [OLD_RULES]、[REQUIREMENTS]、[DESIGN]、`skill-temp/{{job_name}}/results/`、`skill-temp/{{job_name}}/old-results/`
6. [FIND] 名稱或用途相近的 skill：找專案的 `skills/`、`.claude/skills/`、`~/.claude/skills/`、`~/.claude/plugins/`
7. [IF] 使用者要改的 skill 找不到，或同一個有好幾份：
   - [ASK] [OLD_SKILL]：是哪一份，附上找過的位置
8. [CHOOSE] 這次是哪一種：
   - 不適合（只供查詢，不用做出東西）：[END]
   - 接著試跑（有 [DESIGN]，`skill-temp/{{job_name}}/results/` 的每一句也都過了）：[GOTO]「試跑」
   - 接著檢查（[DESIGN] 的檔案都寫好了）：[GOTO]「檢查」
   - 接著寫（[DESIGN] 寫了「使用者同意了」）：[GOTO]「寫成檔案」
   - 接著問（已經有 [DESIGN]）：[GOTO]「問到完整」
   - 接著設計（已經有 [REQUIREMENTS]）：[GOTO]「設計流程」
   - 接著確認（只有 [OLD_RULES]）：[GOTO]「確認需求」
   - 重構（要整份重寫、合併或重新拆分）：[GOTO]「盤點舊規則」
   - 小改（說得出要改哪裡）：[GOTO]「小改」
   - 建立（沒有現成的 skill）：[GOTO]「確認需求」

## Phase 2 小改

1. [LOAD] `rules/old-skill.md`、`rules/wording.md`、`rules/steps.md`、`rules/files.md`
2. [IF] [OLD_SKILL] 在 `synced/` 或 `plugins/`：
   - [COPY] [OLD_SKILL] 到 `{{skill_path}}`
3. [EDIT] `{{skill_path}}`：使用者指定的地方
4. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/check.ts" "{{skill_path}}"`
5. [CHECK] 改到的每一行：對照每一條規定
6. [SHOW] 改了哪幾行：附上還沒動的舊問題
7. [CHOOSE] 有沒有留下來的測試：
   - 有 `evals/`：[GOTO]「測試」
   - 沒有：[GOTO]「收尾」

## Phase 3 盤點舊規則

1. [LOAD] `rules/old-skill.md`、`rules/undecided.md`、`templates/old-rules.md`
2. [IF] 沒有備份，或使用者要重新備份：
   - [WRITE] `skill-temp/{{job_name}}/.gitignore`：只寫一個 `*`
   - [COPY] [OLD_SKILL] 到 `skill-temp/{{job_name}}/backup/skills/`
   - [WRITE] `skill-temp/{{job_name}}/backup/.claude-plugin/plugin.json`：只寫 `name`
3. [DELEGATE] 盤點 [OLD_SKILL]：
   - [READ] `skill-temp/{{job_name}}/backup/skills/`：[OLD_SKILL] 的每一個檔案
   - [FIND] 會用到 [OLD_SKILL] 的其他檔案：用到哪些檔案和產物
   - [FIND] [OLD_SKILL] 提到的檔案、工具和指令：還在不在
   - [WRITE] [OLD_RULES]：每一條舊規則，照範本分到它的概念底下
   - [CHECK] [OLD_RULES]：對照備份的每一行
4. [READ] [OLD_RULES]：每一條
5. [SHOW] 每一個概念：散在哪幾個 skill，附上重複、矛盾和沒有用到的舊規則
6. [GOTO]「確認需求」

## Phase 4 確認需求

1. [LOAD] `rules/requirements.md`、`templates/requirements.md`
2. [SHOW] [REQUIREMENTS]：照範本填
3. [IF] [REQUIREMENTS] 或 [OLD_RULES] 有 [UNDECIDED]：
   - [ASK] [UNDECIDED]：每一件要怎麼決定
4. [CHECK] [REQUIREMENTS]：對照每一條規定
5. [WRITE] [REQUIREMENTS]：加上使用者的每一個決定
6. [GOTO]「設計流程」

## Phase 5 設計流程

1. [LOAD] `rules/files.md`、`rules/phases.md`、`rules/steps.md`、`rules/wording.md`、`rules/tests.md`、`templates/design.md`、`templates/new-skill.md`
2. [IF] 重構：
   - [LOAD] `rules/old-skill.md`
3. [IF] 還沒有這次的 [DESIGN]：
   - [WRITE] [DESIGN]：照範本從上到下填，每一條規定都寫出來
4. [IF] 回頭來改 [DESIGN]：
   - [EDIT] [DESIGN]：拿掉「使用者同意了」那一行
   - [EDIT] [DESIGN]：只改這次有問題的地方
5. [CHECK] [DESIGN]：對照每一條規定和每一條舊規則
6. [GOTO]「問到完整」

## Phase 6 問到完整

1. [LOAD] `rules/shared/constitution.md`、`rules/undecided.md`
2. [DELEGATE] 找 [DESIGN] 的漏洞：
   - [READ] [DESIGN]：每一行
   - [SHOW] 一張清單：拿 [EXAMPLE] 把 [DESIGN] 從頭走一遍，列出每一件 [UNDECIDED] 的事
3. [IF] 清單上有使用者決定過的事：
   - [EDIT] [DESIGN]：把 [REQUIREMENTS] 裡的答案改進對應的步驟和規定
4. [IF] 還有 [UNDECIDED]：
   - [ASK] [UNDECIDED]：每一件要怎麼決定
   - [EDIT] [REQUIREMENTS]：加上使用者的答案
   - [EDIT] [DESIGN]：把使用者的答案改進對應的步驟和規定
   - [GOTO]「問到完整」
5. [CONFIRM] [DESIGN]：列出每個 skill 的 Phase、會動到的檔案、每一條規定和出處、合併或改寫或刪掉的舊規則、以後可能的修改各動哪裡、AI 決定的做法、每一句測試、測試最多花多少
6. [IF] 使用者要改：
   - [GOTO]「設計流程」
7. [EDIT] [DESIGN]：最上面加一行「使用者同意了」和測試最多花多少
8. [GOTO]「寫成檔案」

## Phase 7 寫成檔案

1. [LOAD] `rules/wording.md`、`rules/files.md`、`templates/new-skill.md`、`templates/new-rules.md`
2. [WRITE] `{{skill_path}}`：[DESIGN] 列出的每一個檔案
3. [COPY] `${CLAUDE_SKILL_DIR}/rules/shared/constitution.md` 到 `{{law_path}}`
4. [IF] 重構：
   - [EDIT] `{{caller_path}}`：[DESIGN] 列出的每一個
   - [DELETE] `{{old_path}}/{{old_file}}`：[DESIGN] 標成刪除的才刪
5. [CHECK] 寫好的檔案：對照 [DESIGN] 的每一項
6. [GOTO]「檢查」

## Phase 8 檢查

1. [LOAD] `rules/wording.md`、`rules/phases.md`、`rules/steps.md`、`rules/files.md`
2. [IF] 重構：
   - [LOAD] `rules/old-skill.md`
3. [DELEGATE] 逐行檢查新 skill：
   - [READ] `{{skill_path}}`：每一個檔案
   - [SHOW] 有問題的每一行：對照每一條規定，附上行號和原因
4. [CHECK] 新 skill：對照回報的每一個問題
5. [SHOW] 回報的每一個問題：改成什麼，沒改的寫原因
6. [RUN] `node "${CLAUDE_SKILL_DIR}/scripts/check.ts" "{{skill_path}}"`
7. [CHECK] 新 skill：對照腳本列出的每一個問題
8. [IF] 有做範本：
   - [CHECK] 範本：填回 [EXAMPLE] 的內容，對照 [EXAMPLE]
9. [IF] 有寫程式碼：
   - [CHECK] 程式碼：實際執行每一段，對照 [EXAMPLE]
10. [GOTO]「測試」

## Phase 9 測試

1. [LOAD] `rules/tests.md`、`templates/new-test.yaml`、`templates/new-unrelated-test.yaml`
2. [IF] 還沒有 `{{skill_path}}/evals/`：
   - [WRITE] `{{skill_path}}/evals/{{test_name}}/case.yaml`：[DESIGN] 的每一句測試，照範本填
3. [IF] 測試寫錯，或和改過的 skill 對不上：
   - [EDIT] `{{skill_path}}/evals/`：只改這次有問題的地方
4. [IF] 使用者還沒同意花費，或同意的已經用完：
   - [CONFIRM] 測試的花費：跑幾次對話、最多花多少
5. [RUN] `claude plugin eval "{{test_root}}" --case "{{skill_name}}-*" --scaffold --ablation {{ablation}} --runs 3 -j 6 --model sonnet --allow-tools Write Edit --max-cost-usd {{budget_left}} --trust-plugin --no-publish --output-dir "skill-temp/{{job_name}}/results/{{skill_name}}/"`
6. [IF] 重構，而且舊版還沒跑過這些測試：
   - [COPY] `{{skill_path}}/evals/` 到 `skill-temp/{{job_name}}/backup/new-evals/{{skill_name}}/`
   - [RUN] `claude plugin eval "skill-temp/{{job_name}}/backup/" --eval-dir new-evals --case "{{skill_name}}-*" --scaffold --ablation none --runs 3 -j 6 --model sonnet --allow-tools Write Edit --max-cost-usd {{budget_left}} --trust-plugin --no-publish --output-dir "skill-temp/{{job_name}}/old-results/{{skill_name}}/"`
7. [READ] `skill-temp/{{job_name}}/results/`、`skill-temp/{{job_name}}/old-results/`：每一份 `aggregate-result.json`，成品在 `evidence`
8. [SHOW] 每一句的結果：新版、舊版和沒有 skill 時各過幾次，附上每一邊 `normal` 的成品
9. [CHOOSE] 結果是哪一種：
   - 測試寫錯：[GOTO]「測試」
   - 小改後都過了，或小改不用測：[GOTO]「收尾」
   - 小改後有沒過的：[GOTO]「小改」
   - 有沒過的，或比舊版差：[GOTO]「設計流程」
   - 都過了，或不用測：[GOTO]「試跑」

## Phase 10 試跑

1. [LOAD] `rules/shared/constitution.md`、`rules/trial.md`
2. [IF] [OLD_SKILL] 在 `synced/` 或 `plugins/`：
   - [ASK] [OLD_SKILL]：請使用者停用，兩份同時在會測不準
3. [SHOW] 試跑時會停下來幾次：每次問什麼
4. [IF] 重構：
   - [SHOW] 備份的位置：回報合格之後會刪掉
5. [ASK] 合格的每一條：請使用者開新對話貼上 `less-info` 那句，對照每一條回報
6. [CHOOSE] 結果是哪一種：
   - 沒自己啟用、沒照著做、停錯地方、看不懂或不好改：[GOTO]「設計流程」
   - 做出來的東西不對：[GOTO]「確認需求」
   - 合格，或不用試：[GOTO]「收尾」

## Phase 11 收尾

1. [IF] [OLD_SKILL] 在 `synced/` 或 `plugins/`，而且還沒停用：
   - [ASK] [OLD_SKILL]：請使用者停用，兩份會同時載入
2. [IF] 這次有建立 `skill-temp/{{job_name}}/`：
   - [DELETE] `skill-temp/{{job_name}}/`
3. [CHECK] 留下的檔案：對照 [OUTPUT]，沒有多的
4. [SHOW] 完成的檔案：列出放在哪裡
5. [END]

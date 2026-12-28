---
name: {{skill_name}}
description: {{purpose}}。{{when_to_use}}時使用。不用於{{out_of_scope}}。
---

# SOP

對話壓縮過之後：摘要不算讀過檔案，從第一個 Phase 重新開始，使用者回答過的不再問

## Phase 1 {{phase_1_name}}

1. [LOAD] `{{law_path}}`
2. [IF] 沒有提供{{input}}：
   - [ASK] {{input}}：請使用者提供
3. [CHOOSE] 是哪一種：
   - {{case_a}}：[GOTO]「{{phase_2_name}}」
   - {{case_b}}：[GOTO]「{{phase_3_name}}」

## Phase 2 {{phase_2_name}}

1. [LOAD] `{{rule_path}}`
2. {{phase_2_step}}
3. [CHECK] {{phase_2_result}}：對照每一條規定
4. [GOTO]「{{phase_3_name}}」

## Phase 3 {{phase_3_name}}

1. [LOAD] `rules/output.md`
2. [CHOOSE] {{output}}是哪一種：
   - {{kind_a}}：[LOAD] `{{kind_a_path}}`
   - {{kind_b}}：[LOAD] `{{kind_b_path}}`
3. [CHECK] {{output}}：對照每一條規定
4. [SHOW] {{output}}：照範本填
5. [END]

---
name: write-spec
description: 將自然語言功能需求整理成 plan package 的 `spec.md` 與 `checklists/requirements.md`。`new` 模式建立下一個 `specs/plans/NNN-<slug>/` 並初始化 `truth-delta.md`；`revise` 模式依新答案改寫既有最新 plan 的 spec 與 checklist。不得寫入 `specs/truth/**`。
user-invocable: false
---

# Write Spec

`write-spec` 是每次迭代的 plan 起點。它只描述「這次要改什麼」，不直接修改系統 truth。即使需求是修改或刪除既有行為，`new` 模式也建立新的 plan package，讓舊 plan 保持歷史，`specs/truth/**` 代表目前系統真相。

呼叫者指定模式：`new`（預設）或 `revise`。

# SOP

## Phase 1 -- 讀取脈絡

1. READ 使用者需求、呼叫者要求、`specs/plans/` 既有編號、`specs/truth/**` 的高層現況，以及 `specs/truth/techstack.md`。
2. READ `rules/techstack-conflict-check.md`，需求與 techstack 不一致時依該規則處理。
3. READ `templates/spec.template.md`、`templates/spec.example.md`、`templates/requirements-checklist.md`、`templates/requirements-checklist.example.md`。
4. 存在才讀：READ `.claude/constitution/CONSTITUTION.md`、`.claude/constitution/shared.md`、`.claude/constitution/skills/write-spec/spec.md` 與 `.claude/constitution/skills/write-spec/requirements-checklist.md`，視為高於本地 artifact 規範的約束。
5. 依模式分支：
   - `new`：READ `rules/plan-folder-naming-and-output-location.md`；WRITE 建立 `specs/plans/NNN-<slug>/`、`checklists/` 與 `truth-delta.md` 骨架。
   - `revise`：READ `rules/revise-mode-writeback-and-cleanup.md`，定位目標 plan；不建立新目錄、不動 `truth-delta.md`。

## Phase 2 -- 收斂缺口

1. THINK 整理主要使用者目標、核心流程、顯性限制、品質期望、可能的 ADD / MODIFY / DELETE 意圖與範圍邊界。
2. DELEGATE 高影響缺口與 techstack 衝突，以 Skill tool 呼叫 `specforge:clarify`（techstack 衝突的提問為 `MUST`，須問到有答案才繼續，不受 `_shared` 的題數預算與延後規則限制）；何時問、問幾題、不腦補，依 `skills/_shared/clarify-and-gaps.md`。本 skill 的高影響缺口：會改變故事切分、需求歸戶、主要流程、角色權限、範圍邊界、成功標準，或高影響修改／刪除既有 truth 行為。未收斂前停止。

## Phase 3 -- 建立或修訂 spec 語意骨架

1. READ 切分故事或需求歸戶時，讀取 `rules/user-story-split-and-priority.md` 與 `rules/fr-nfr-ownership-stories-and-global.md`。
2. THINK 收斂可獨立驗證的 User Stories、Priority、故事專屬 FR / NFR、全域需求、邊界情況、關鍵實體、成功標準與假設。spec 不寫 Given / When / Then 情境；驗收 Gherkin 由 `specforge:spec-by-example` 負責。
3. THINK 把輸入裡的舉例、證明點、狀態與公式寫入它真正說明的項目：舉例不壓成一句摘要，不複製到不需要它的 FR；輸入有狀態或數量公式，審查要找得到且與需求一致；輸入沒有的就省略。
4. THINK 涉及既有 truth 的需求，標明預期是新增、修改或刪除，但不在本 skill 寫 truth。

## Phase 4 -- 產出並自檢

1. WRITE `new`：寫入 `specs/plans/NNN-<slug>/spec.md` 與 `checklists/requirements.md`。`revise`：依修訂規則回寫目標 `spec.md` 與 checklist，並清除被新答案推翻的舊敘述。
2. READ `rules/spec-completeness-and-consistency-check.md`，逐項自檢，不符立即修正。

## Phase 5 -- Handoff

1. WRITE 向使用者回報 plan package 路徑、本次是否進入 `specforge:clarify`、仍保留的 `NEEDS CLARIFICATION` 或假設，以及是否可進入 `specforge:spec-by-example` 或 `specforge:technical-research`。`new` 另報 truth-delta 路徑；`revise` 另報**被改動的 section 清單**（供 orchestrator 做差異摘要）與實際回寫的檔案。

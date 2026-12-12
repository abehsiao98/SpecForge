---
name: stack-onboard
description: 維護期流程：把新 stack 納入 plugin 的 stack registry 的 onboarding 閘門契約（profile + skeleton → smoke scenario≥1 → 停下交使用者審 → 核可後才 commit）。不由終端 init 呼叫，不生成任何 stack。
user-invocable: false
---

# Stack Onboard（維護期閘門）

給 **plugin 維護者**新增 stack 用的流程骨架。不是終端使用者流程，`init` 不會呼叫；本 skill 本身也不生成任何 stack。

本塊只立**流程骨架**；具體某 stack 的 skeleton 怎麼生成，隨該 stack 落地（brick 3/4）時才帶入。此處不寫任何 stack 專屬的生成邏輯。

## 閘門（依序，不可跳）

1. **profile**：建 `skills/init/templates/stacks/<end>/<id>/profile.md`。
   - frontmatter：`end`（不加引號，須等於上層目錄名）、`id`（不加引號，須等於末層目錄名）、`title`、`slot`、`bdd_runner`、`prereqs`（非空 list）、`summary`（一行，說明這個 stack 適合什麼情況；init 讓使用者選 stack 時顯示）、`test_command`（跑該端整套 BDD 的指令；init 據此產生 justfile 的 `test-<端>`）。
   - 內文章節比照既有 profile：Run（聚焦）/ DB·容器 / DSL→step / Smoke / Feature 接線與地雷 / 版本 placeholder，另有 init 會讀的三個必備章節（標題須逐字相符）：
     - `## Install`：init Step 5 在 `pnpm install` 與契約生成之後依序執行的指令（code block；沒有就寫「無」與理由）。
     - `## Verify`：init Step 6 的完成標準：指令（code block）＋一行通過條件（含 scenario≥1）。
     - `## techstack 片段`：依 techstack 分類分段，init Step 4 據此組合 `specs/truth/techstack.md`：
       - `### 三個基礎問題`（必備）：三行 `- BDD：…`、`- 端：…`、`- 驗收 feature：…`。
       - `### 資料`／`### 測試與驗證`／`### 共用與工具鏈`：只放要併進該共用分類的表格列（`| 類別 | 採用技術 | 用途 |` 形狀，不含表頭）；沒有就不寫。
       - 其餘任何 `###`：該端專屬分類（例：`### 後端（services/core）`），整段含表頭，init 原樣貼進 techstack。
2. **skeleton**：建 `skeleton/`（含 `PLACEHOLDERS.md`），並把 BDD feature glob 接到 `specs/truth/features/<end>/**`。地雷：glob 相對於 **init 後的目的 slot**，不是 template 內的深度。同一端已有 stack 時，新 stack 的 skeleton 要帶與既有 stack 逐字相同的 `.feature`（例：core 的 `Health`、`SecurityBaseline`；檔名照各自慣例），步驟自己實作。
3. **結構驗證**：`node --test scripts/check-registry.test.ts` 必須維持綠（registry validator 涵蓋新的 `profile.md`［frontmatter 鍵、三個必備章節、`### 三個基礎問題` 及其下各恰一行、非空的 `- BDD：`／`- 端：`／`- 驗收 feature：`］/ `skeleton/`／同一端各 stack 的 `.feature` 逐字相同）。
4. **smoke**：跑該 stack 的 smoke，**scenario ≥ 1**；0 scenario 一律視為失敗。
5. **停下**：把生成的 harness / skeleton 與 smoke 結果交給使用者（plugin 維護者）審。
6. **核可後才 commit**：只在使用者核可後，才把新 stack commit 進 **plugin repo 的** `skills/init/templates/stacks/<end>/<id>/`。
7. **無可行 BDD 執行方式**：停下並明講，不硬湊假 / placeholder harness 讓 smoke「通過」。

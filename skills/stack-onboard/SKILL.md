---
name: stack-onboard
description: 維護期流程：把新 stack 納入 plugin 的 stack registry 的 onboarding 閘門契約（profile + skeleton → smoke scenario≥1 → 停下交使用者審 → 核可後才 commit）。不由終端 init 呼叫，不生成任何 stack。
user-invocable: false
---

# Stack Onboard（維護期閘門）

給 **plugin 維護者**新增 stack 用的流程骨架。不是終端使用者流程，`init` 不會呼叫；本 skill 本身也不生成任何 stack。

本塊只立**流程骨架**；具體某 stack 的 skeleton 怎麼生成，隨該 stack 落地（brick 3/4）時才帶入。此處不寫任何 stack 專屬的生成邏輯。

## 閘門（依序，不可跳）

1. **profile**：建 `skills/init/templates/stacks/<end>/<id>/profile.md`。frontmatter：`end`（不加引號，須等於上層目錄名）、`id`（不加引號，須等於末層目錄名）、`title`、`slot`、`bdd_runner`、`prereqs`（非空 list）。內文章節比照既有 profile：Run / DB·容器 / DSL→step / Smoke / Feature 接線與地雷 / 版本 placeholder / techstack 片段。
2. **skeleton**：建 `skeleton/`（含 `PLACEHOLDERS.md`），並把 BDD feature glob 接到 `specs/truth/features/<end>/**`。地雷：glob 相對於 **init 後的目的 slot**，不是 template 內的深度。
3. **結構驗證**：`node --test scripts/check-registry.test.ts` 必須維持綠（registry validator 涵蓋新的 `profile.md` / `skeleton/`）。
4. **smoke**：跑該 stack 的 smoke，**scenario ≥ 1**；0 scenario 一律視為失敗。
5. **停下**：把生成的 harness / skeleton 與 smoke 結果交給使用者（plugin 維護者）審。
6. **核可後才 commit**：只在使用者核可後，才把新 stack commit 進 **plugin repo 的** `skills/init/templates/stacks/<end>/<id>/`。
7. **無可行 BDD 執行方式**：停下並明講，不硬湊假 / placeholder harness 讓 smoke「通過」。

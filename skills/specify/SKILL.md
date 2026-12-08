---
name: specify
description: 描述或修改需求的入口。把自然語言需求整理成 plan package（spec、驗收 Gherkin、有畫面時的靜態雛形），並一次產出給使用者審查的訊息。新需求開新一輪；上一輪尚未建置完成時，改為修訂該輪。
user-invocable: true
---

# Specify

`specify` 是使用者描述或修改需求的唯一入口。它只負責排序內部 skill 並輸出一次審查訊息，不重做 clarify 與衝突檢查的邏輯（由 `specforge:write-spec` 內部處理）。

# SOP

## Step 1 -- 判斷模式

1. READ `specs/plans/` 下所有 `NNN-*`，取編號最大的一輪為最新一輪。
2. 判斷：
   - 最新一輪的 `tasks.md` 不存在，或仍含任何 `- [ ]`（`/build` 尚未完成）→ `revise`，目標是該輪的 plan package。
   - 否則（沒有任何 plan，或 `tasks.md` 已全數勾完）→ `new`。
   - 使用者說「開新的一輪」時一律 `new`（例如放棄未完成的一輪、改做別的需求）。
3. 開頭先向使用者明說本次是 `new` 還是 `revise`；`revise` 同時說明修訂的是哪一個 plan。

## Step 2 -- 依序執行

1. 以 Skill tool 呼叫 `specforge:write-spec`，帶入模式（`revise` 時指定目標 plan package）；它自行處理 clarify 與 techstack 衝突檢查。`revise` 時記下它回報的「被改動的 section 清單」。後續 `spec-by-example` 與 `ui-plan` 都帶入同一個目標 plan package。
2. 呼叫 `specforge:spec-by-example`，產出或更新驗收 `features/acceptance/*.feature`。`revise` 時對驗收 feature 檔做 diff，記錄被改動的 Rule／Example。
3. 需求涉及畫面（UI 涉及：有頁面、表單、互動流程或使用者可見的狀態）時才呼叫 `specforge:ui-plan`；沒有畫面就跳過。
4. 回頭檢查 spec、驗收 Gherkin、雛形三者一致；不一致就回到對應 skill 修正，修完再檢查。

## Step 3 -- 審查訊息

全部完成後，只向使用者輸出一則審查訊息，內容：

- 摘要，不超過 10 行：做什麼、不做什麼、會被拒絕的情況。
- 驗收 feature 檔路徑，以及每個 Rule 的標題。
- 雛形路徑（有跑 `ui-plan` 時）。
- `revise` 模式另列「改了哪些 Rule、Example」（來源：write-spec 的 section 清單，加上驗收 feature 檔的 diff）。

摘要只給使用者看，不寫入任何檔案。

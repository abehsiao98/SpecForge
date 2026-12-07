# Rule 1 - 修訂只能針對最新且 `/build` 未完成的 plan

- Level: `MUST`
- `revise` 只能修訂 `specs/plans/` 中編號最大、且 `/build` 尚未完成的 plan；新舊 plan 不混寫。
- 呼叫者明確指定目標 plan 時優先採用指定值，但仍須符合上述條件。未指定時取最新 plan；無法唯一判定時停止並請使用者指定，不自行擇一。
- 若目標已是舊輪，或其 `/build` 已完成，必須停止並回報，建議改走 `new` 模式；不得改寫舊 plan 或把新需求混進舊 plan。
- `revise` 不建立新的 `NNN-<slug>/` 目錄。

# Rule 2 - 回寫範圍只限目標 `spec.md` 與其 checklist

- Level: `MUST`
- 目標 `spec.md` 與同 plan 下的 `checklists/requirements.md` 是唯一回寫範圍；不改其他 plan、`truth-delta.md` 或 `specs/truth/**`。checklist 不存在時只回寫 spec，並在回報中說明。
- 發現問題牽涉其他 plan 或 truth 時，只在回報中揭露風險，不順手修改。
- 每個已確認答案寫回最能承接其責任的 section，不可只追加在文末備註：
  - 故事邊界、角色、主要流程：對應使用者故事、敘述與優先級原因
  - 故事專屬規則：該故事的 FR / NFR；跨故事規則：全域需求
  - 錯誤、斷線、衝突處理：邊界情況；名詞、欄位、關係、狀態：關鍵實體
  - 可量測門檻：成功標準；前提與邊界：假設
- 答案影響多個 section 時全部更新，但各 section 只寫自己的責任，不重複貼同一段。
- 若同一概念出現多種稱呼，統一為一個 canonical 名稱（SHOULD）。
- 完成回報必須列出被改動的 section 與實際回寫的檔案。

# Rule 3 - 被新答案推翻的舊敘述必須清除，不可並存

- Level: `MUST`
- 新答案與既有敘述衝突時，以新答案取代或刪除舊文字；不可用「另外補充」疊在舊內容旁，讓互斥說法並存。
- 衝突橫跨多個 section 時逐一清理（含故事、FR / NFR、邊界情況、成功標準、假設與 checklist）。
- 答案未完全定案時，只保留一個明確暫時狀態（`NEEDS CLARIFICATION` 或 deferred 並寫理由），不可同時保留兩種互斥選項，也不可用腦補補洞。

## Bad Example

原文「房主先手」保留，另加一行「補充：澄清後改成隨機先手」。正確做法是刪掉「房主先手」，改寫成「系統 MUST 在對戰開始時隨機決定首位出牌玩家」。

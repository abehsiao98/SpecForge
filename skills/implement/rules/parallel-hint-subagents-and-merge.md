# Parallel Hint, subagents, merge and review

1. `MUST` `[P]` 只是「理論上可平行」的許可；無 `Parallel Hint` 時不表示必須綁成同一輪。當前 phase 有 `Parallel Hint` 時，本輪任務集就是 Hint 列出的全部 `[P]` tasks，每個派一個獨立 subagent，不得只做第一個。未標 `[P]` 的序列 task 不得併批；Feature phase 預設序列。
2. `MUST` 每個 subagent 的 prompt 必須包含：讀哪個 plan 的 `tasks.md`、第幾個任務、職責就是開發此任務，並寫明衝突處理（目標檔若已被其他 subagent 改過，先讀最新內容、自己 merge 這條 DSL 的改動）。不得在 `tasks.md` 再貼完整 prompt，不得在 prompt 重寫 DSL／Why／Read（已在該 task 與 Phase `Shared Must Read`）。
3. `MUST` 同檔衝突策略分兩種：
   - Feature phase 或非 Phase 3 的 task 若修改同一檔案、同一模組責任邊界，或依賴同一份尚未穩定的驗證結果，必須序列。
   - Phase 3 的 `[P]` 批次即使寫同一檔，仍各派 subagent、直接改檔；後寫入者先讀最新檔再 merge 自己那條 DSL。review 只做 review，不負責合併 diff。
   - 有明確整合 task 時，前置 task 完成後由整合 task 收斂。
4. `SHOULD` 平行批次完成後，先確認每個 task 各自的局部完成條件，再做整體收斂驗證（Phase 3 由 review task 承擔）；不得只驗證其中一個就整批視為完成。
5. `MUST` Phase 3 review task 必須啟動 subagent 去 review，且等該批全部回來後才啟動、不得與該批平行。本輪所有 Feature phase 的 `Test Scope` 跑起來不得有 undefined step（失敗只能是 assertion 或產品行為）。有 issues 就修正、再啟動 subagent review，重複直到沒有任何問題；review 通過前不得解鎖 Feature Green。

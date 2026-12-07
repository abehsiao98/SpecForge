# Task selection and continuous run

1. `MUST` 使用者指定 `T###`、`US#`、phase 或其他範圍時，先在範圍內選 task；未指定則依 `tasks.md` 由上到下找第一個「未完成且已解鎖」的 task 作為 One-Shot 起點。`已解鎖` 依 `Dependencies`、phase／story 前置關係與目前勾選狀態判斷，不得自行跳過仍被阻塞的 task。
2. `MUST` by default 就是 don't stop until deliver / One-Shot：驗證並回寫 `[X]` 後，重算下一個已解鎖且屬於本次範圍的 task，直到交付；使用者不必再寫這句，寫了也不改變一輪任務集邊界。One-Shot 不是把後面的序列 task 一次攤開，也不是跳過驗證與回寫。只有指定範圍已完成、已無技術上可行的下一步，或外部限制使後續客觀不可執行時才可停止。重算時以最新 `tasks.md` 勾選狀態與實際程式碼狀態為準。
3. `MUST` 一輪任務集恰好 1 個已解鎖 task；有 `Parallel Hint` 則為 Hint 列出的整批 `[P]`（不是只拿第一個）。無 `Parallel Hint` 時，只有多個 task 都明示 `[P]`、前置條件一致且 `parallel-hint-subagents-and-merge.md` 允許，才可擴大為同輪平行批次；未標 `[P]` 的 task 一律序列。跳步驟的細部禁止事項以 `no-skipping-steps.md` 為準。

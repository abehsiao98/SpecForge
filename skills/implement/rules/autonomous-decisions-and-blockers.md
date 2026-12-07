# Autonomous decisions and blockers

1. `MUST` 實作期間不得因一般規格缺口停下來向使用者要澄清。缺口若可由當前 task 的 `Read`／`Dependencies`、phase 的 `Shared Must Read`／`Boundary`、既有程式碼或技術棧邊界收斂，必須自行做專業判斷（Setup／Foundational 等一般 phase 以該 task 的 `Read`、`Dependencies`、既有程式碼與最小可逆方案為依據）。只有工具、權限、檔案缺失或環境限制讓後續步驟客觀不可執行時，才可停止續跑。
2. `MUST` 模糊處無法消失時，選最小變更、最低耦合、最易驗證且最可逆的方案；若 phase `Boundary` 已指定不確定性的落點，假設只能侷限在該邊界內。不得把未收斂的規則硬編碼到多個 handler、page 或 state module（例：先手判斷集中在單一 domain helper，而非散落多處）。
3. `SHOULD` 理想路徑受環境、工具或外部資源限制、但仍有可行替代時，先採替代方案繼續推進（局部受限不等於整體停工），完成回報時揭露替代方案、受限原因與仍待外部條件解除的部分。

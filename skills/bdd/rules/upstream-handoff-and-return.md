# Upstream handoff and return

1. `MUST` 開始前必須已有：使用者指定的介面 `feature file` 或其明確區塊、同模組 `dsl.md`，以及該 feature 實際使用的介面根共用 `dsl.md` rows。只拿到 acceptance Gherkin、需求敘述或零散實作想法、缺同模組 DSL 或雙層 DSL 時，不由 `specforge:bdd` 自行補成規格或猜落地語意。`feature file` 承接行為邊界；模組 DSL 與實際使用的根共用 rows 承接步驟詞彙、參數與落地語意（按需查找與投影見 `modular-truth-on-demand-and-symlinks.md`）。
2. `MUST` 工作範疇必須收斂到單一介面 `feature file`，或該檔內可明確指出的 `Rule`、`Example`、scenario family 或等價區塊。範疇跨多個介面、跨多個不相干 feature，或只以模糊能力名稱描述而無法對應到具體區塊時，先澄清，不直接實作。同次 invocation 推進的多個 slices 都必須屬於同一個已指定範疇。
3. `MUST` 發現缺口時先分辨類型：使用者沒說清楚本輪範疇、目標入口或要處理哪個區塊，屬澄清缺口，走 `specforge:clarify`；缺口來自 `feature file`、模組 DSL 或根共用 DSL 的邊界不清、詞彙缺失、驗收結果矛盾（例：Then 與 DSL 的權威狀態定義不一致）或合併後無法唯一落地，屬上游交付缺口，回交 `specforge:dsl-refine` 或使用者指定的上游流程。不可把上游缺口偽裝成下游實作細節，在 step definitions、helper 或產品碼中自行吸收。
4. `MUST` 不可自行改寫上游規格換取下游進度：可回報缺口、矛盾與阻塞，但不得改寫 `feature file`、模組 DSL 或根共用 DSL 來讓本輪開工。即使只是 wording 調整，只要影響行為邊界、參數語意、權威狀態或 DSL 唯一落地性，都視為上游修改。只有使用者明確要求切回上游流程，或上游修訂完成後，bdd 才重新承接更新後的交付物。

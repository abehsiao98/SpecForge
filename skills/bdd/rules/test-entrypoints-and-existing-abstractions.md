# Test entrypoints and existing abstractions

1. `MUST` 進入 `red`／`green`／`refactor` 前，先盤點專案現有的 `feature` 目錄、step definitions、support files、hooks、fixtures、產品碼落點與測試啟動方式。專案已有目錄結構、命名規約或 runner 就沿用，不無故另起平行結構；落點依現況決定，不從規格層猜檔案位置。
2. `MUST` 每輪先找出最窄且可重複的 rerun 策略（單一 scenario 名稱、`Rule`、feature 檔、spec 檔或等價方式）。承接模組化 truth 時 focused runner 的必要層級依 `modular-truth-on-demand-and-symlinks.md`。runner 無法精準 rerun 時，記錄選用的最小可接受範圍與原因。不可把「先跑整包比較保險」當預設。
3. `SHOULD` Given 的前置狀態優先沿用最快且最穩定的既有技術入口（API fixture、factory、seed helper、builder、repository helper、測試專用 service），而非預設走完整 UI；慢的互動留給真正的 Act。只有 `feature file`／`dsl.md` 明確要求以 UI 層驗收 Given，或既有入口不足時，才在 Given 用端到端流程。
4. `SHOULD` 新增 abstraction 前，先確認既有 page object、service helper、fixture、parameter type、assertion helper 能否承接；只差小幅擴充就延伸，只有責任邊界明顯不合才新增支撐層，不重複創造同能力的新名詞。

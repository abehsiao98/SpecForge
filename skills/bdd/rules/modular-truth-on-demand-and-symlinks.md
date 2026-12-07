# Modular truth on demand and symlinks

1. `MUST` 對 `{介面}/{模組}/{能力}.feature`，以同一個 `{介面}/{模組}/dsl.md` 作為模組 DSL，不從能力名稱猜其他 DSL 來源。模組 DSL 完整讀取；介面根 `{介面}/dsl.md` 只補讀該 feature 實際使用的共用 rows，不為單一 feature 預載全部共用 rows。每個 step 的候選定義集合 = 同模組 DSL + 該 step 實際使用的介面根共用 rows。
2. `MUST` 合併查找後每個 feature step 必須恰好得到一個可落地定義。零定義代表 DSL 缺失；多重定義代表 DSL 邊界或詞彙不唯一；兩者都停止受影響範圍並回交 `specforge:dsl-refine`。`specforge:bdd` 不得自行新增、改寫或擇一採用 DSL 定義來解除（例：兩筆定義時挑參數較少的）。
3. `MUST` 不得在 BDD 重新分類模組與共用句型：句型屬模組 DSL 或介面根共用 DSL 已由 `specforge:dsl-refine` 的 truth ownership 決定，bdd 只承接。即使句型看似可被其他模組重用，也不得搬到介面根 DSL、複製到另一模組 DSL，或以 step definition 共用程度反推歸屬；既有歸屬造成缺失、重複或無法唯一落地時回交 `specforge:dsl-refine`，不以下游目錄整理取代上游決策。
4. `MUST` Truth symlink 是條件式策略，只在專案已採用時套用，不得要求所有專案新增 symlink。已採用時以 `{介面}/{模組}` 資料夾為單位投影（模組內 feature files 與 `dsl.md` 一起），介面根共用 `dsl.md` 可獨立投影。禁止複製 truth 內容、逐一為 feature 建 symlink，或在已投影的模組資料夾內再為 feature 或 `dsl.md` 建逐檔連結。
5. `MUST` 承接模組化 truth 的 focused runner 必須能分別以模組、單一 feature、scenario name 執行測試，且三種入口都沿用同一套專案測試樹與 step definitions，不為 focused rerun 複製 feature 或另建平行 runner。現有 runner 缺任一層級時，先列為測試入口阻塞或待補能力，不宣稱模組化 truth 已完整承接。

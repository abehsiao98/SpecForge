# 規則落點

- Level: `MUST`

- **根憲法 `CONSTITUTION.md`** 只承接治理邊界：治理原則、讀取順序、目錄約定與規則格式邊界。某個 skill 的某個 artifact 該有什麼欄位、語意、禁止事項或 example，不得寫進根憲法（會讓根檔膨脹、破壞模組化）。
- **`shared.md`** 只收跨多個 skill、多種 artifact 都會重複使用的規則（例：說明文字使用繁體中文）。只服務單一 skill／artifact 的規則（例：API 成功與失敗回應分流，只有 `specforge:api-plan` 的 contract artifact 使用）寫進 `skills/<skill>/<artifact>.md`。判斷以「誰會直接消費這條規則」為準，不是主題看起來是否通用。
- **`skills/<skill>/<artifact>.md`** 以 artifact 為最小落點：每個 `.md` 只處理單一 artifact（例：`skills/write-spec/spec.md` 與 `skills/write-spec/requirements-checklist.md` 分開）；只有兩條規則同時約束同一個 artifact，才放同一檔。

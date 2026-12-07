# Rule 1 - Acceptance feature files 必須留在 plan package

- Level: `MUST`
- 輸出位置固定為 `specs/plans/NNN-<slug>/features/acceptance/*.feature`；它是本次迭代的業務驗收，不是 interface truth，不得寫入 `specs/truth/features/**`。

# Rule 2 - Acceptance 切檔以業務 journey 為準

- Level: `SHOULD`
- 每份 feature 描述 PM 可 review 的完整業務 journey 或明確業務規則，檔名描述業務情境（如 `開局後同一串延續且不擋對戰.feature`），不按 API endpoint、資料表、前端元件或 step definition 切檔（如 `post-room-message-api.feature`）。
- 同一 journey 有多個重要變體時，用多個 Rule / Example，不過度拆檔。

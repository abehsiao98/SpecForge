# Rule 1 - 高影響未定事項就地標記 `# [need clarification]`

- Level: `MUST`
- 會改變驗收結果、規則歸屬、切檔方式或成功標準的未定事項，標在對應 feature 的規則或步驟旁，格式固定為 `# [need clarification] ...`，不改拼法、不藏在檔尾摘要，也不為了安置標記額外新增 `Background`。
- 例：付款期限規則旁標 `# [need clarification] 付款期限是從「送出訂單」還是「進入付款頁」開始計時？`

# Rule 2 - 先寫出 Gherkin 與標記，再立刻升級 `specforge:clarify`

- Level: `MUST`
- 先把 feature files 與標記寫出，讓疑點落在具體 artifact 上；之後只要仍有高影響缺口，就立刻委派 `specforge:clarify`，不拖到後續 skill 或實作階段。
- 不在疑點落位前就把模糊需求口頭丟給使用者。提問預算與排序（每輪 1 至 3 題、最高影響優先）依 `skills/_shared/clarify-and-gaps.md`；本 skill 排序優先看：是否改變驗收結果、Journey 分支、切檔或 Rule 歸屬。

# Rule 3 - 高影響缺口不得腦補，低影響不濫標

- Level: `MUST`
- 缺口會改變驗收標準或流程走向時，`specforge:clarify` 回答前不得假設答案並寫成既定規則；可保留 `# [need clarification]` 與暫時結構。
- 純文案、欄位命名偏好等低影響差異不貼標記，回寫時自行收斂（SHOULD）。

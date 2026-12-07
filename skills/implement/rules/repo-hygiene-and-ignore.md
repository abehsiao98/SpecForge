# Repo hygiene and ignore

1. `MUST` 只補強與目前 repo 實際相關的 ignore surface（git、Docker、ESLint 等實際使用或即將使用的工具鏈）。相關與否依 repo 現況、`plan.md`、`techstack.md`、設定檔是否存在判斷；沒有對應工具鏈就不建立多餘 ignore 檔。
2. `MUST` ignore 檔已存在時只增補缺少的關鍵項目（如 `node_modules/`、`dist/`、`build/`、`.env*`、coverage、tool cache），保留使用者既有內容；不得重寫整份或刪除使用者自定義條目。
3. `SHOULD` hygiene 在 setup／toolchain 類 task 前後或新工具鏈首次引入時處理；若與當前 task 無關且不影響後續執行，可延後，不得每輪重新全面審查而打斷主流程。

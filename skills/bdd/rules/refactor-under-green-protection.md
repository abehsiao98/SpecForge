# Refactor under green protection

1. `MUST` `refactor` 只能在綠燈保護下進行：進入前，當前 slice 或本輪要整理的 slices 必須已由 focused test 或最小代表性測試集合保護，且每次整理後重跑。仍有未釐清的紅燈、間歇性失敗或與重構無關的測試噪音時，先回 `red`／`green` 處理。前提是「行為已成立」，不是「功能快做完了」。
2. `SHOULD` 優先清理範疇內的重複 step wording、可抽的 parameter／data table type、硬編碼測試資料、命名失焦與被破壞的薄 glue。目標是讓後續同範疇 slices 更容易前進，不追求與本輪行為無關的大型架構整理；只改善局部可讀性卻放大風險與變動面時保守處理。
3. `MUST` `refactor` 只可整理 step definitions、helpers、fixtures、assertion helpers、產品碼結構與命名，不可悄悄改掉已核准的業務行為。若發現需要改變 `feature file` 邊界、`dsl.md` 詞彙或驗收結果，停止並回交上游，不在本地重新定義規格。
4. `MUST` 重構若需要跨出指定範疇（改多個不在本輪授權內的 `feature files`、介面邏輯或上游 DSL），停止並回報原因，讓使用者重新拍板範疇（scope guard）；能在當前 `feature file` 或明確區塊內完成的，就限制在其內，不因「現在最順手」擴成跨模組、跨介面的整理。
5. `MUST` 產品碼也要酌量整理，對照已讀的 tech-spec（與存在時的憲法）及 VSA／SOLID：slice 自包含、無 god object、無重複。此整理同樣只在綠燈保護下進行（見第 1 條），每次整理後重跑 focused tests；不得因此改變行為或越出本輪範疇（第 3、4 條）。
   - Good：把散在兩個 slice 的重複折扣計算收進該 slice 自己的 handler，整理後 focused tests 仍綠。
   - Bad：為了「去重複」把多個 slice 的邏輯塞進一個共用 `OrderManager`，且整理後沒重跑測試。

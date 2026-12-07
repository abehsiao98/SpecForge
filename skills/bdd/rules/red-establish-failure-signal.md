# Red: establish the failure signal

1. `MUST` 每個 `red` slice 開始前，先宣告本輪要驅動的單一 slice，以及對應的最窄 focused test 入口（單一 scenario、`Rule`、feature 檔或等價的 focused rerun）。專案無法做到單一 slice rerun 時，選最小可接受範圍，不直接跑整包。沒有明確目標 slice 的測試修改不算有效的 `red`。
2. `MUST` 新 slice 必須先讓對應測試以合理方式失敗，確認它真的在驅動本輪需求，才進入 `green`。skeleton 已存在也要至少重跑 focused test，確認目前 failure 與此 slice 有關；不可在沒觀察過 failure 時直接寫完整功能後宣稱完成 `red`。
3. `MUST` `red` 只建立失敗訊號：可建立或調整測試骨架、step definitions、fixtures、assertion hook-up 與最小必要的編譯通路，但不可提前把產品行為補到能轉綠。為了讓測試可執行而補的最小樣板程式，目的只能是露出更真實的 failure，不可偷跑商業邏輯。完成條件是「失敗訊號清楚」，不是「功能差一點就做好」。
4. `SHOULD` 範疇內連續做多個 `red` 時，一個 slice 一個 slice 建立紅燈：前一個形成穩定紅燈再切下一個；不一次為多個未完成 slice 鋪大量骨架。第一個 slice 的失敗若混雜、無法歸因或被更上層錯誤遮蔽，先修正失敗訊號品質，不繼續鋪下一個。

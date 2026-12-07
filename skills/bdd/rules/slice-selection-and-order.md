# Slice selection and order

1. `MUST` 同次 invocation 可在指定範疇內 sequentially 推進多個 slices，但任何時刻只鎖定一個當前 slice，不可把多個 slices 打包成同一輪寫碼與驗證；當前 slice 達成該入口的完成條件後，才可選下一個。
2. `MUST` 選下一個 slice 時，優先選能以最小增量形成獨立紅綠回饋的行為；slice 依賴前置基礎能力時，先選能建立該能力的最小驅動 slice。不可為了後面 slices 的方便，一開始就鋪大量尚未被當前 slice 驅動的抽象層（例：通用 turn engine）。
3. `MUST` 不可跨出使用者指定範疇吸收相鄰需求（不預做未來 slice）：只推進屬於指定 `feature file` 或其明確區塊的 slices。途中發現相鄰 `Rule`、其他介面或 feature 也會受影響，除非當前 slice 無法在原範疇內成立，否則不擴張；確需跨範疇時停止並回報，讓使用者重新拍板或回交上游。「之後可能會需要」不等於範疇授權。
4. `SHOULD` `Scenario Outline` 或資料家族可在同次 invocation 內連續推進，前提是它們仍屬同一個業務規則或同一種行為差異。不同 rows／Examples 實際代表不同商業規則時，先回上游規格拆分，不在 bdd 階段硬吃；Data Table 同時含 setup 與 assertion 資料時，確認核心行為仍只有一個。
5. `SHOULD` slice 完成定義包含行為訊號與局部整潔度：達成入口完成條件（`red` 有效失敗訊號；`green` 目前 slice 已轉綠；`refactor` 重構後仍由代表性測試保護）、focused test 訊號清楚，且沒留下明顯重複 step、臨時碼、錯誤命名或失焦 abstraction，才進下一個 slice。目標是「可安全繼續」，不是「看起來差不多」。

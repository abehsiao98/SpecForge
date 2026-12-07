# Green: minimal code to pass

1. `MUST` `green` 必須從當前 `red` failure 出發：只能根據 focused test 已觀察到的 failure 補碼，沒有 `red` 訊號不得宣告進入 `green`。failure 與本輪 slice 無關、過於上游或被其他錯誤遮蔽時，先回頭修正 `red`。補碼對應當前 failure，而非想像中的完整功能。
2. `MUST` 每次補碼只解決目前 slice 的 failure，不得偷跑未選定行為。不可因預見下一個 slice 會需要某能力，就一次寫進額外路徑、角色、flags 或 branches；下一個 slice 若迫使設計調整，由下一輪的 `red`／`green` 訊號驅動。
3. `MUST` step definitions 保持薄層：只負責匹配 step、解析參數、進入 assertion 或委派 helper，不在同一個 step 堆疊大量建態、跨頁流程與多重斷言（例：`When("玩家提交猜測 {string}", g => battlePage.submitGuess(g))`）。多個 steps 共享底層行為時抽 helper、page object、service、fixture 或 parameter／data table type，不在 step definition 內互相呼叫。依 feature 檔名硬切 step definitions 是高風險訊號，優先按 domain concept 組織。
4. `SHOULD` 同次 invocation 在範疇內連續轉綠多個 slices 時，前一個 slice 必須先得到獨立綠燈才可切下一個，不可用模糊的「大致上過了」代替。slice 雖綠但留下明顯重複 step、硬編碼資料或暫時碼時，先做最小整理再決定是否繼續。

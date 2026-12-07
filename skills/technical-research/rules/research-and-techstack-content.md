# research.md 與 techstack.md 的內容與落點規則

## 落點

- Level: `MUST`
- `research.md`（決策過程）寫入 plan package：`specs/plans/NNN-<slug>/research.md`，不放進 truth。
- `techstack.md` 是 truth artifact：只寫 `specs/truth/techstack.md`，不得在 plan package 各存一份。它必須是全系統完整現況，不得只描述本次增量，也不得寫「其餘以 001/002 為準」。
- 完成後委派 `specforge:truth-delta` 記錄 `specforge:technical-research` 的 ADD / MODIFY / DELETE / NOOP。

## research.md

- Level: `MUST`
- 每個決策區塊都要有標題、`Decision`、`Rationale`、`Alternatives considered`：不可只列結論，也不可只列優缺點卻沒有明確採納方案。
- 只寫本次 feature 需要拍板的技術決策、取捨與限制，每個決策都能回扣到 `spec.md` 的需求、範圍或成功條件；與本次無關的通用技術教學、百科整理刪掉或縮成附註。
- `Alternatives considered`（SHOULD）：至少 1 個、實際可選且會導致不同 trade-off 的方案，不湊近義重述；未採用理由明確時簡短說明。
- 未驗證的容量、效能、相容性或營運假設（SHOULD）：在 `Rationale` 明示，或在交付時列為後續 spike／驗證項；不可把未量測數值或推測限制寫成已拍板事實，讓後續實作能接手剩餘風險。

## techstack.md

- Level: `MUST`
- 是高層技術堆疊總覽，不是逐條重寫 research 決策；詳細取捨、替代方案與長理由留在 `research.md`。
- 至少包含 `技術堆疊總覽` 與 `本次開發不引入的技術`。`技術堆疊總覽` 內每個分類用同樣欄位的表格（`類別`、`採用技術`、`用途`）；沒內容的分類整段刪掉，保留的分類欄位一致。
- 只列最終採用與明確排除的技術（SHOULD）；未拍板或只短暫評估過的候選留在 research 的 `Alternatives considered`。分類用後續規劃／實作易接手的高層視角（前端、後端、資料與媒體處理、測試與驗證），粒度避免切碎成 dependency 清單。
- `測試與驗證` 必須看得見每個已確認存在的端各自的 BDD techstack（前端 webapp 與後端 API 的 runner 分列，用途寫它跑哪一端的 Gherkin、打畫面還是 API／權威狀態），不可只列一個通用測試框架。
- 測試策略沒被使用者改判時，各端預設都是 E2E（後端 E2E 用該端 BDD techstack 打 API 與權威狀態，不是只打領域函式），不得把 E2E 列進 `本次開發不引入的技術`，也不得寫「先單元測、E2E 以後補」。只有使用者明確說「這端先不要 E2E」才可排除。research 中 BDD techstack 與測試策略同樣各自成為獨立決策或按端列明。

# 每一輪和檔案位置的規定

## 長期的規格

- `specs/truth/`：系統現在的樣子，每一種規格只有這一份，只有 `/build-product` 會改
- `specs/truth/features/{{feature}}.feature`：使用者審過的規則和例子，只有併入的程式能寫
- `specs/truth/features/{{feature}}.ai.feature`：AI 在審過的規則底下加的例子
- `specs/truth/features/bindings.yaml`：綁定，每一句 Gherkin 每一端怎麼做、檢查什麼
- `specs/truth/contracts/`：API 契約
- `specs/truth/data/`：資料模型
- `specs/truth/techstack.md`：用了哪些技術，`/build-product` 也不改

## 每一輪

- 一個故事：一段使用者做得完、看得到結果的事，例如「結帳並付款」，不是「折扣碼欄位」這種片段
- 一輪的上限：5 個故事，其他的留到下一輪
- 新的一輪：最大的編號加一，寫成三位數，後面接英文短名，例如 `specs/plans/001-discount-code/`
- 這一輪：步驟裡的 `{{round}}`，只寫資料夾的名稱，例如 `001-discount-code`，新的一輪就是剛編好號的，其他時候是叫這個 skill 時寫明的，沒寫就照步驟找，步驟也沒寫就是編號最大的
- 起點：步驟裡的 `{{start_commit}}`，這次開工時的 commit，寫在 `tasks.md`，改了什麼都和它比
- 以前的輪：留著不改

## 每一輪的檔案

- `acceptance/`：使用者審的驗收 Gherkin，裡面的「待確認：」是使用者還沒回答的題目
- `ui/`：雛形，每一份都有全部的畫面，最新的雛形是編號不超過這一輪、最大、有 `ui/` 的那一輪
- `tasks.md`：做到哪裡，只有 `/build-product` 改，它叫的 skill 只讀

## 專案規範

- `.claude/constitution/`：這個專案自己的規範，等於使用者說的

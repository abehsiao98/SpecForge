# 每一輪和檔案位置的規定

## 長期的規格

- `specs/truth/`：系統現在的樣子，每一種規格只有這一份，只有 `/build` 會改
- `specs/truth/features/`：每一端的 Gherkin 和 `dsl.md`，放在「端/模組」底下
- `specs/truth/contracts/`：API 契約
- `specs/truth/data/`：資料模型
- `specs/truth/techstack.md`：用了哪些技術，`/build` 也不改

## 每一輪

- 一個故事：一段使用者做得完、看得到結果的事，例如「結帳並付款」，不是「折扣碼欄位」這種片段
- 一輪的上限：5 個故事，其他的留到下一輪
- 新的一輪：最大的編號加一，寫成三位數，後面接英文短名，例如 `specs/plans/001-discount-code/`
- 這一輪：步驟裡的 `{{round}}`，新的一輪就是剛編好號的，其他時候是叫這個 skill 時寫明的資料夾，沒寫就是 `specs/plans/` 裡編號最大的
- 以前的輪：留著不改

## 每一輪的檔案

- `acceptance/`：使用者審的驗收 Gherkin
- `ui/`：雛形
- `tasks.md`：做到哪裡，只有 `/build` 會寫

## 專案規範

- `.claude/constitution/`：這個專案自己的規範，等於使用者說的，每一條都照著做，對話壓縮過之後也要重讀

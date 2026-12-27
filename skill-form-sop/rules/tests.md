# 測試的規定

## 測什麼

- 要測的 skill：使用者會直接叫的，其他的跟著叫它的那個一起測
- `{{test_root}}`：plugin 的 skill 寫整個 plugin 的資料夾，才讀得到共用的檔案，其他的寫 skill 自己的資料夾
- `{{ablation}}`：建立的寫 `with-without`，和沒有 skill 比，其他的寫 `none`
- 花費：使用者同意的是全部加起來的上限，建議 5 美元，每跑一次就扣掉 `costUsd`，剩下的填進 `{{budget_left}}`

## 測哪幾句

- 每個 skill 都有的：`normal`、`less-info`、`unrelated`
- 流程會走不同路的情況：各加一句，例如需求太大、缺技術
- 說法：像使用者平常說的話，不提 skill 的名稱
- `normal`：[EXAMPLE] 的輸入一字不改，最後加「其他你決定」，讓它一次做完
- `less-info`：同一句拿掉一項少不了的資訊
- `unrelated`：要做「不用於」裡的一件事
- 會存檔的 skill：`normal` 再加「成品也貼在回覆裡」
- 要先有檔案才能測的：測試的資料夾放 `scaffold.sh` 準備檔案，`case.yaml` 的 `context` 寫 `scaffold_script: scaffold.sh`

## 過關條件

- 判斷的依據：只看最後的回覆就看得出來，評分的 AI 看不到使用者說的話和原文
- 成品：寫 [EXAMPLE] 的成品看得到的特徵，例如每個待辦都有負責人
- 少給的資訊：寫該問哪一項，沒問，或先填了一個答案，都算沒過
- 要執行指令的步驟：不寫進條件，Windows 上測不了，留到「試跑」看

## 怎麼看結果

- 過了：有 skill 的三次都過
- 比舊版差：同一句話，舊版的成品有、新版的沒有
- 測試寫錯：沒過的每一份成品，都和 [EXAMPLE] 的成品對得上
- skill 要改：有一份成品和 [EXAMPLE] 的成品對不上，規定沒寫到的也算
- 沒跑完：`partial` 是 `true`，不算過

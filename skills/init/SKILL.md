---
name: init
description: 建立新產品專案。檢查環境、讓使用者選 core、問專案名稱，再由 script 複製骨架、鎖定版本、安裝並驗證。專案開始時執行一次。
user-invocable: true
disable-model-invocation: true
---

# Init

固定的工作都由 `node "${CLAUDE_PLUGIN_ROOT}/skills/init/scripts/init.ts" <指令>`（以下寫成 `node INIT`）完成。你只負責問使用者問題，再把結果轉告使用者。不要自己複製或修改模板，也不要替使用者安裝工具。

## Step 1 -- 檢查環境

執行 `node INIT probe`。輸出的 JSON 有兩部分：
- `common`：每個專案都要的工具。
- `ends`：每一端可選的 stack。`ok` 表示本機可用；`missing` 列出缺的工具。

`common` 有任何一項 `ok: false` 就停止。列出缺的工具、需要的版本（`need`）、目前找到的版本（`found`）與安裝方式（`install`），請使用者裝好後重跑 `/specforge:init`。

## Step 2 -- 選 stack

只有一個 stack 的端直接用它。有多個 stack 的端（目前只有 core）用選擇題問使用者：每個選項寫 `title` 與 `summary`，並標「本機可用」或「缺 <工具>」。**不標推薦**，core 用哪個由使用者決定。使用者選了缺工具的 stack，就停止並給安裝方式。

## Step 3 -- 專案名稱

問專案名稱（例：`My Shop`），執行 `node INIT names "<名稱>"`。如果衍生不出英文代號（例如名稱全是中文），請使用者給一個（小寫英文開頭，例：`my-shop`），加上 `--name <代號>` 重跑。

把以下內容一次列給使用者確認：名稱、英文代號、開發資料庫名稱、各端 stack。

## Step 4 -- 建立專案

使用者確認後，在背景執行 `node INIT create "<名稱>" --core <id> [--name <代號>]`，等它結束，不要中途打斷或重跑。它會在目前目錄建立專案、把套件鎖在 stack 範圍內的最新版、安裝、跑各 stack 的檢查；目錄原本不是 git repo 時，還會 `git init` 並建第一個 commit。需要網路與 Docker，第一次可能要十幾分鐘。

失敗時（結束碼非 0），把 `✘` 後面的訊息與完整輸出的路徑轉告使用者。不要修改模板或產生的檔案來讓它通過。init 不覆寫既有檔案，要重跑就得先移除這次產生的檔案；這件事請使用者決定。

## Step 5 -- 回報

轉述輸出最後的 `✔`、`⚠` 與 `ℹ` 各行：專案名稱與衍生值、所選 stack、各項檢查的結果（通過幾個 scenario 或測試）、git 狀態。有 `⚠` 時，照它寫的修法告訴使用者。有 `ℹ` 時，列出那些套件並說明：專案用的是 stack 範圍內的版本；要用新版，得先由維護者更新 stack，這由使用者決定。最後提示：下一步用 `/specify` 描述第一個需求；`just check` 跑全部檢查。

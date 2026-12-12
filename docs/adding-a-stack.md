# 新增 stack（維護者）

把一個新 stack 加進 `/specforge:init` 的選項。這是維護 plugin 的工作；使用者跑 init 時不會新增 stack。init 的程式不用改：目錄本身就是 registry。

1. **建目錄** `skills/init/templates/stacks/<端>/<id>/`，裡面放：
   - `skeleton/`：init 原樣複製到該 stack 的 `slot`。專案名稱寫成變數（清單見 `skills/init/scripts/init.ts` 的 `nameValues`）。
   - `stack.ts`：`export default { … } satisfies StackDefinition`（型別在 `skills/init/scripts/stacks.ts`），寫 slot、需要的工具、安裝與檢查指令、techstack 片段。測試指令的輸出要數得出通過幾個 scenario：`count.pattern` 的第 1 組抓數字，`count.sample` 放一行 runner 實際印出的摘要（靜態測試會用它驗 pattern）。指令需要固定的環境變數時寫在 `env`。
2. **套件版本**用各生態系的原生寫法寫範圍（package.json 寫 `^5.0.0`，csproj 寫 `10.*`）；init 建專案時換成範圍內最新的精確版號。frame 的 `pnpm-workspace.yaml` catalog 已列的共用工具鏈，一律寫 `"catalog:"`。
3. **接上 features**：BDD 要讀 `specs/truth/features/<端>/**`（路徑相對於 init 後的 slot）。同一端已有 stack 時，要帶與既有 stack 逐字相同的 `.feature`（檔名照各自慣例），步驟自己實作。
4. **靜態檢查**：`node --test "scripts/*.test.ts"` 要綠。
5. **實際建一次**：`node skills/init/scripts/init.ts create "Stack Check" --<端> <id> --dir <空目錄>` 要整個跑完；0 個 scenario 算失敗。
6. **交給使用者審**：附上骨架與檢查結果，使用者核可後才 commit。
7. 找不到能真的跑 BDD 的做法，就停下來說明，不要用假的 harness 讓檢查變綠。

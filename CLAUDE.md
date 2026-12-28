# specforge

Claude Code plugin 形式的 BDD 框架（Claude-only）。使用者以 `init` 建立專案，之後只用 `/specify` 與 `/build`；AI 產出規格、程式碼與測試。

## 文件

| 檔案 | 放什麼 | 什麼時候讀 |
| --- | --- | --- |
| `docs/intent.md` | 意圖：使用者的原文與核准的目標 | 做設計、判斷有沒有偏離時 |
| `docs/decisions.md` | 定案：原則、產品流程、架構、stack 與版本 | 改 skill、stack、模板或做設計前 |
| `docs/plan.md` | 計畫：現在在哪、順序、待使用者決定的事 | 每次開工 |
| `docs/feedback.md` | 實際跑過（real-run、試跑、審查）發現的問題與證據 | 開工、跑完驗證後 |
| `docs/adding-a-stack.md` | 照著做的說明：新增 stack | 做那件事時 |

寫文件的規則：
- 每件事只寫在一個地方；別處要提就指過去，不再寫一遍。計畫只有 `plan.md` 一份。
- 改就改那一處：定案變了直接改寫成新的，不留舊說法、不加「取代」；做完的從 `plan.md` 刪掉。改程式時，受影響的文件在同一個 commit 一起改。
- 讀程式就看得出來的不寫進文件；過期、重複或用不到的直接刪，git 留著歷史。
- `intent.md` 只收使用者的原文與核准過的目標，AI 不改寫。

## 程式在哪

- `skills/`：plugin 的 skill，不含技術名稱；每個 skill 的測試在它自己的 `evals/`。`skills/init/scripts/init.ts` 建立專案。
- `shared-rules/`：好幾個 skill 共用的規定（`docs/decisions.md`「skill」）。
- `agents/`：skill 指定用的 AI，現在只有審測試的 `reader.md`，只能讀檔案。
- `stacks/`：stack 模組，目錄即 registry（說明在 `stacks/registry.ts` 開頭）：`shared/` 是共用層，依領域分資料夾（語言在 `shared/languages/<語言>/`），`<端>/<id>/` 是各 stack 的 `stack.ts`、骨架與規範。版本寫死在這裡的精確版號，`init` 只照抄。
- `scripts/`：維護這個 repo 用的檢查與實機驗證。
- `skill-form-sop/`：建立、修改、重構 skill 用的 skill（維護者用，plugin 不載入）。`~/.claude/skills/skill-form-sop` 是連到這裡的資料夾連結，改這一份就生效；換電腦要重建連結。
- `.claude/skills/upgrade-stacks/`：維護者更新或新增技術的 skill（不隨 plugin 出貨）。`stacks/` 的技術與版本只由它改；新增一整個 stack 照 `docs/adding-a-stack.md`。

## 驗證

- 靜態：`node --test "scripts/*.test.ts"`：stack 的設定、init、模板附的工具，和每個 skill 的格式。
- 實機：`node scripts/real-run.ts [--core <id>]`（需要網路與 Docker）：每個 core 各建一個全新專案，init 全綠、專案裡的 `just check` 綠、git 乾淨，而且第一個 commit 只有 init 寫的檔案與 lockfile，才算模板沒壞。接著加入固定的探測（`scripts/probe/` 的契約與 `stacks/core/<id>/probe/` 的實作），`just check` 再綠一次，起 core 送探測的輸入，每個都要照契約回應。每個 core 只留最新的一個專案。
- skill 的行為：照 `skill-form-sop/` 的「測試」跑它的 `evals/`；要花錢，跑之前先問使用者。

先討論、再計畫、再實作，不另開文件：討論的結論寫進 `docs/decisions.md` 或 `docs/plan.md`，細部計畫寫在 `plan.md` 該項底下。建立或修改 skill 一律照 `skill-form-sop/`。

## 規則

- 只依 `docs/` 的定案與計畫做事；沒寫的就問使用者，不要從 git 歷史或其他專案（如 `C:\ICA`）撿回舊決策。
- 檔名、目錄名一律英文（ASCII）；檔案內容可以是中文。
- 使用者偏好：
  - 專案要輕：只有能讓我們少維護東西的工具才採用。
  - 需求問題問使用者，技術問題自己決定。
  - 要使用者決定時，用選擇題，附上背景說明和推薦選項。
  - 大的工作先用白話說明計畫，再問使用者一次。
  - 做完而且檢查都過，就直接 commit 並推上 `main`，不開分支和 PR。
  - 臨時用的小程式也一律用 TypeScript。
  - 重構時敢刪、敢重寫，不在舊的旁邊再疊一層。
  - 判斷設計好不好看目標，不是看現有的程式。

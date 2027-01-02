# specforge

Claude Code plugin 形式的 BDD 框架（Claude-only）。使用者用 `new-project` 建立產品專案，之後只用 `/discuss-requirements` 與 `/build-product`；AI 產出規格、程式碼與測試。這個 repo 是框架本身，不是產品專案：`just`、`/discuss-requirements`、`/build-product` 都不在這裡跑。

## 開工

1. `git pull`：使用者常換電腦，也會在雲端工作。
2. 讀 `docs/intent.md`，再讀 `docs/plan.md` 的「現在」和「順序」。使用者沒說要做什麼，就接著做「順序」的第 1 項。
3. 只讀那一項指到的檔案和章節，不用把文件全部讀完。

## 有變更或新需求時

一律先改文件，再改程式：

1. **找衝突**：所有文件要一致。把新的要求和這一份 `CLAUDE.md`、`docs/intent.md`、`README.md` 的「決定」、`docs/decisions.md` 的定案、`docs/plan.md` 的每一項待辦和「待決定」、`docs/feedback.md` 的問題比對。
2. **有衝突就先問**：用選擇題寫明和哪一條衝突，每個選項得到什麼、放棄什麼，由使用者取捨。使用者選好之前，文件和程式都不動。
3. **改文件**：受影響的每一份一次改到一致，再搜尋舊的說法，確定沒有留在別的地方。
4. **排順序**：程式要改的寫進 `docs/plan.md` 的「順序」，因為這次變更而不用做的待辦直接刪掉。不確定哪一項先做就問使用者。
5. **改程式**：文件推上 `main` 之後，才照「順序」開始改。

## 文件

| 檔案 | 放什麼 | 什麼時候讀 |
| --- | --- | --- |
| `docs/plan.md` | 現在做到哪、接下來的順序、還沒決定的事 | 每次開工；有變更時讀整份 |
| `docs/decisions.md` | 使用者同意過的做法 | 有變更時，和改 skill、`stacks/` 或做設計之前，讀相關的那幾節 |
| `docs/feedback.md` | 發現了還沒修的問題（F 加編號） | 要修那一個時；有變更時找相關的 |
| `docs/intent.md` | 使用者要的是什麼：目標、流程、分工和不做的事 | 每次開工 |
| `docs/adding-a-stack.md` | 怎麼新增一個 stack | 做那件事時 |
| `README.md` | 給第一次看的人：環境、設計、流程、每個 skill 和產物，「🚧」是還沒做好的；「決定」是使用者做過的決定，一條一句 | 有變更時讀「決定」；改到那些，或做好標「🚧」的時，一起改 |

說法不一樣時：
- 要做成什麼樣子，以 `docs/intent.md` 為準；怎麼做，以 `docs/decisions.md` 和 `README.md` 的「決定」為準。互相矛盾就問使用者。
- skill 或程式和這些決定不一樣，`docs/plan.md` 又沒列，就問使用者哪個才對。

寫文件的規則：
- 寫給沒看過之前對話的人看：寫明是什麼、在哪裡、誰做、做到怎樣算完，不寫「上面的」、「之前那個」。
- 只寫重點。讀程式或 skill 就看得出來的不寫；原因只在不寫就會被改回去時留一句。
- 一件事只寫在一個地方，別處用名稱指過去，不用順序的編號。
- 定案變了直接改寫，不留舊說法。過期的直接刪；做完的待辦和修好的問題，和程式在同一個 commit 刪掉。git 留著歷史。
- `docs/intent.md` 只寫使用者確認過的意圖：使用者改變想法、也確認過新的寫法才改，不收對話原文。
- 不另開文件：討論的結論寫進 `docs/decisions.md` 或 `docs/plan.md`。

## 用詞

- 產品專案：使用者用 `new-project` 建出來的專案。
- 端：`core`（後端）、`web`（網頁）、`mobile`（手機 App）。
- stack：一端用的一套技術，放在 `stacks/<端>/<id>/`，例如 `stacks/core/hono/`。
- 模板：`stacks/` 裡會複製進產品專案的東西，分成骨架（`files/` 的程式和設定）和 stack 規範（`rules/` 的寫法）。
- 一輪：用 `/discuss-requirements` 談一次需求，再用 `/build-product` 做完。檔案在產品專案的 `specs/plans/NNN-<slug>/`。
- 紅和綠：測試或檢查沒通過和通過。假綠：產品做錯了，測試卻還是通過。
- 綁定：寫明一句 Gherkin 怎麼做、檢查什麼：要先有哪些資料、契約的哪個操作、雛形上的哪個東西、存下來的資料該是什麼。寫在 `bindings.yaml`。
- 通用測試碼：照 Gherkin 和綁定，從外面測每一端的 TypeScript 程式。和功能無關，每一端、每個 stack 都用同一支。
- 突變測試：故意改壞程式的一小處，看測試會不會紅。沒紅就可能是假綠。產品專案用 `just mutate` 跑。
- 規格結構變更：動手前要先給使用者確認的資料表和 API 改變（`docs/decisions.md`「規格結構變更」）。

## 程式在哪

- `skills/`：plugin 的 skill。每個 skill 的測試在它自己的 `evals/`。
- `shared-rules/`：好幾個 skill 共用的規定。
- `agents/reader.md`：`review-bindings` 用的 AI，只能讀檔案。
- `stacks/`：模板和寫死的版本。結構和每個欄位的說明在 `stacks/registry.ts`。
- `scripts/`：這個 repo 的靜態檢查，和實機驗證的 `real-run.ts`。每個領域的測試在它自己的 `tests/`：`bad-code/` 是故意寫錯的程式，用來確認模板的 lint 和架構測試真的擋得住；`stacks/acceptance/tests/` 是通用測試的樣本和故意做錯的例子，用來確認它真的會紅。`update-acceptance.ts <產品專案>` 只把修好的通用測試碼更新到已經建好的專案。
- `.claude/skills/write-skill/`：建立、修改、重構 skill 一律照它做（維護者用，plugin 不載入）。
- `.claude/skills/upgrade-stacks/`：更新或加入技術的 skill（維護者用，不隨 plugin 出貨）。

## 驗證

| 改了什麼 | 要通過什麼 |
| --- | --- |
| 程式、skill 或模板 | 靜態檢查：`node --test "{scripts,{stacks,skills,.claude/skills}/**/tests}/*.test.ts"`，不用 Docker |
| `stacks/` 或 `new-project.ts` | 再加實機驗證：`node scripts/real-run.ts`，每個 core 各建一個全新的產品專案，跑完全部檢查，確認故意寫錯的程式都擋下、通用測試故意做錯的例子都會紅、測試放鬆時突變測試抓得到，再送固定的請求、攻擊的請求和照契約產生的亂數請求，最後用瀏覽器試正式建置的網頁。要網路、Docker 和 `just`；`--core <id>` 只跑一個 |
| skill 的行為 | 再加它的 `evals/`，做法在 `.claude/skills/write-skill/SKILL.md`「測試」。不用 Docker |
| 只有文件 | 不用跑測試，確認指到的檔案和章節都在 |

## 規則

- 先討論、再計畫、再實作。只依 `docs/` 做事；沒寫的就問使用者，不要從 git 歷史或其他專案（如 `C:\ICA`）撿回舊決策。
- 需求問題問使用者，技術問題自己決定。
- 要使用者決定時，用選擇題，附上背景說明和推薦選項。
- 大的工作先用白話說明計畫，再問使用者一次。
- 做完而且檢查都過，就直接 commit 並推上 `main`，不開分支和 PR。
- 試跑和 skill 的測試用 Sonnet 跑，討論、設計和判斷結果用 Opus。
- 專案要輕：只有能讓我們少維護東西的工具才採用。
- 從源頭解決問題：找出原因，直接改原本那一處，舊的做法刪掉或重寫。不在旁邊加補丁，也不在別的檔案加說明去補它。
- 判斷設計好不好看目標，不是看現有的程式。
- 檔名、目錄名一律英文（ASCII）；檔案內容可以是中文。
- 臨時用的小程式也一律用 TypeScript。

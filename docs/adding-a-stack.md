# 新增 stack

把一套新技術加進 `new-project` 的選項：在 `stacks/<端>/<id>/` 加一個資料夾，`new-project` 和 skill 都不用改。只在這個 repo 做，使用者不在產品專案裡擴充。

先讀 `stacks/registry.ts`：開頭寫資料夾的結構，`StackDefinition` 寫 `stack.ts` 的每個欄位。這份只寫那裡沒有的，寫法照現有的 stack。

## 每個檔案放什麼

### `stack.ts`

- `verify`：lint、型別檢查、架構測試、資安基線和 `just accept <端>`。`new-project` 和 `just check` 都跑這些。
- `acceptance`：怎麼啟動這一端給通用測試碼測，一行指令。功能的測試只有 `stacks/acceptance/` 那一支，新的 stack 不用自己接，也不寫功能的測試步驟。
- `mutation`（只有 core）：怎麼叫這個語言的突變測試工具，和哪些是產品的程式。用現成的工具，改壞之後跑的還是通用測試碼。寫法照現有的 stack。
- `techstack`：不寫版號。npm 以外的套件，寫版本清單在哪個檔案。
- `dev`：不和 `test`、`verify`、`testServer` 共用建置輸出，`just dev` 開著時 `just check` 也要能跑。
- `migration`（只有 core）：
  - 開發環境啟動時自動套用。測試也從 migration 建資料庫，不另外建表。
  - `risks` 要列：刪表、刪欄位、改名、改型別、選填改必填、既有的表加必填欄位、唯一鍵或外鍵。同一個 migration 剛建的表不算。
- `testServer`（只有 core）：啟動時套用 migration。前端的測試在每一題之前清空 `public` 裡的表，只留名稱以 `__` 開頭的，所以記錄 migration 的表要放在 `public` 以外，或名稱以 `__` 開頭。
- `protected`：
  - 要有：資安管線、執行資安基線的步驟、給通用測試用的啟動檔、測試的共用設定、從契約產生程式的設定、migration 的資料夾，和 lint、型別、架構測試的設定。
  - 不要有：`/build-product` 平常就要改的，例如資料表定義。每個功能都要做的事，例如註冊 endpoint，讓骨架自動處理。
  - 能關掉 lint 的設定檔用 `**/` 開頭，例如 `**/Directory.Build.*`，還不存在的也保護得到。
- `packageCommands`：只有一個 `*` 而且在最後面時，不帶參數的指令也會被擋。不想擋就寫兩個 `*`，例如 `pnpm* install *`。

### 其他資料夾

能有哪些資料夾由 `stacks/registry.ts` 檢查，多的、名字寫錯的都會擋。

- 每個資料夾裡的專案名稱和業務時區都寫成變數，清單在 `skills/new-project/scripts/new-project.ts` 的 `projectValues`。
- `files/`：骨架，複製到 `slot`。建置和測試的輸出寫在它自己的 `.gitignore`。
- `root/`（可以沒有）：工具只在專案根目錄找的檔案，例如 .NET 的 `global.json`。
- `rules/`：只寫這個 stack 特有的寫法，語言共通的寫在 `stacks/languages/<語言>/`。不寫 frontmatter，不連到別的檔案，不拿別的 stack 比較。npm 以外的套件，寫明版本清單在哪裡、沒列的要先問使用者。
- `probe/`（core 一定要有）：照 `/build-product` 的寫法實作 `scripts/probe/` 的契約，給實機驗證用，`new-project` 不複製。web 的照 `stacks/acceptance/tests/project/` 的雛形做。
- `tests/`：檢查這個 stack 的東西，`new-project` 不複製。`tests/bad-code/` 放故意寫錯的程式。

### 新的語言

加 `stacks/languages/<語言>/`：`files/` 放專案根目錄的設定，寫法靠它擋；`rules/`（可以沒有）只寫工具擋不到的寫法（frontmatter 寫 `paths:`）；`module.ts` 寫它保護的檔案和 npm 版本。框架的寫法留在 stack。

## 合格條件

1. **照契約收送**
   - 傳的資料形狀從 `specs/truth/contracts/openapi.yaml` 產生，不手寫。契約改了會跑 `just generate`：自己產生程式的 stack 要接在這裡，或像 .NET 在建置時重產。讀不了拆檔契約的產生器，改讀 `redocly bundle` 打包的單一檔。
   - 請求照契約檢查型別、範圍、長度和格式。path、query 沒送的照契約給預設值；不合的回 400，`errors` 的 key 是契約的欄位路徑，例如 `lines[0]`。
   - 列舉只收契約的字串，時間只收 `Z` 結尾。回應只送契約列出的欄位，選填沒值就不送。錯誤一律是契約的 `ProblemDetails`。
2. **通過資安基線**：feature 只有 `stacks/baseline/` 那一份，stack 自己寫步驟，不另外放 feature。基線沒有例子、但每個 core 都要一樣的，照現有 stack 做：限流回 429 帶 `Retry-After`、每個請求 30 秒逾時回 504、HSTS 一年含子網域（只在正式環境）、CORS 只准 `GET`、`POST`、`PUT`、`DELETE`、每個請求一行 JSON log（不記網址參數、內容和登入資訊）。core 有四份要注意：
   - `clock.feature`：業務程式只從注入的時鐘拿時間。跑測試的環境用和業務時區不同的時區，換不了的就擋掉讀本機時區的 API。
   - `data-conventions.feature`：查套完 migration 的測試資料庫。測試自己建的 schema 名稱用 `_probe` 結尾，它不查。
   - `row-stamps.feature`：用測試在 `row_probe` schema 建的表。表名、欄位名和 ORM 的設定都用 app 自己的，app 的自動填值被拿掉時這裡才會紅。
   - `refusals.feature`：交易做到一半被拒絕，寫過的都要還原。ORM 的交易在正常回傳時會直接 commit 的，模板要自己包一層。
3. **有自己的 lint、型別檢查和架構測試**：程式碼不能用註解關掉規則（ESLint 的 `noInlineConfig`、.NET 的 `SuppressionTests`）。語言的規則用共用層那一份：TypeScript 的 `biome.json` 寫 `"extends": "//"`；C# 的警告當錯誤，slot 的 `.editorconfig` 不寫 `root = true`。在這個 stack 的 `tests/bad-code/` 放故意寫錯的程式，每一處用 `✗ 規則名稱` 標出該被哪一條擋；加一條規則就加一處，再讓 `scripts/bad-code.ts` 的 `badCodeMissed` 跑這個 stack 的檢查（現在只認得已有的 stack），實機驗證才會確認每一處都擋下。
4. **版本只在一份清單，都寫精確的版號**
   - npm：`package.json` 一律寫 `"catalog:"`，版本寫在 `stack.ts` 的 `fills.CATALOG`。兩端都要的搬進共用層。要跑 build script 的套件寫在 `fills.ALLOW_BUILDS`。
   - 其他生態系：stack 自己提供 `packages`，例如 .NET 的 `nuget.ts`。
   - PostgreSQL：core 的測試用 `compose.yaml` 的 `db-test`，不另外寫版本。
   - `/build-product` 之後才會裝的套件也先列進來。跟框架綁死的套件，主版號要和框架一樣，例如 net11.0 配 `11.0.x`。
5. **通用測試測得到**：`stacks/acceptance/tests/project/` 的例子全過，`stacks/acceptance/tests/wrong.ts` 故意做錯的每一組都紅，core 的測試放鬆之後 `just mutate` 抓得到（同一個檔案的 `MUTATED`）。這一端要做到：
   - 啟動檔讀 `ACCEPTANCE_` 開頭的環境變數，用測試碼給的連接埠和資料庫。寫法照現有的 stack。
   - 網頁有自己的伺服器時：它打 core 的請求改送到 `ACCEPTANCE_GATE`，測試才看得到、切得斷；時間用 cookie `acceptance-now` 的。
   - core 能從外面設定現在的時間，可以往回調。限流調高，測試送得很快。
   - 不是網頁的前端：通用測試碼還不會操作，要先加上操作它的方法。
6. **前端的測試打真的 core**：基線的測試測試自己起 `just core-for-tests`（port 5100）和前端（web 用 port 3100），不假造回應。每一題之前清空測試資料庫，一次只跑一題，跑完用 `just db-test-stop` 移除：每個專案都用 port 5433。`just dev` 開著時也要能跑。

## 驗證

1. 靜態檢查通過：`node --test "{scripts,{stacks,skills,.claude/skills}/**/tests}/*.test.ts"`。
2. 實際建一次：
   - core：`node scripts/real-run.ts --core <id>`。
   - 其他端：對每個 core 各跑一次 `node skills/new-project/scripts/new-project.ts create "Stack Check" --core <core> --<端> <id> --dir <空目錄>`，再到產生的專案跑 `just check`。
   - `real-run.ts` 假設 core 以外的端都只有一個 stack。某一端加了第二個，就要一起擴充它。
3. 找不到能從外面測這一端的做法，就停下來說明，不用假的測試讓檢查變綠。
4. 附上骨架和檢查結果給使用者審，同意後才 commit。

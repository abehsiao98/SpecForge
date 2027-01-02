# 檔案的規定

## 各寫什麼

- `SKILL.md`：只寫步驟，也就是做什麼
- `rules/`：只寫規定，也就是怎樣才算做對
- `templates/`：只寫格式，也就是長什麼樣子，每次要改的程式碼也放這裡
- `scripts/`：只放直接執行、不用改的程式碼
- `tests/`：只放測 `scripts/` 的程式，`{{name}}.test.ts`
- `rules/output.md`：只放 [OUTPUT] 的規定，包含語氣

## 什麼時候寫 script

- 每次結果都一樣的事：寫成 script，例如照固定的格式和位置產生檔案、找出下一件做哪一個
- 格式固定、內容要想的：寫成範本
- 要判斷的：寫成規定
- 試跑時 AI 自己臨時寫程式去做的事：那裡少一支 script，補上
- script 產生的檔案：長相和順序寫在 `templates/`，script 照著產生，以後改範本就好

## 怎麼拆 skill

- 一個 skill：只負責一件事，以後要改這件事，只動這一個 skill
- 每次都要一起改的事：放在同一個 skill
- skill 之間：用產物交接，位置和格式固定，不提對方怎麼做
- 叫別的 skill 的主流程：只排順序和跟使用者說話，要多做一段，就加一個 skill 和一行 [CALL]
- 以後可能的修改：做好幾個 skill 時想五個，寫進 [DESIGN]，有一個要動到兩個地方就重拆
- 使用者不會直接叫的 skill：在新的 context 執行，開頭加 `user-invocable: false`、`context: fork`、`background: false`，description 寫「別的 skill 叫它時使用」
- 在新的 context 執行的 skill：不會被壓縮，範本的「對話壓縮過之後」那一行不寫
- 只能由使用者啟用的 skill：開頭加 `disable-model-invocation: true`，例如會建立整個專案的

## 怎麼拆檔案

- 一個檔案：只負責一件事，要不要拆看職責，不看長短
- 一句話講得完的格式：寫成規定，不做範本
- 範本的內容：從真實的例子改，會變的地方換成變數，其他照抄
- 子資料夾裡的檔案：不連到別的檔案

## 什麼時候讀

- 全程都用得到的：在第一個 Phase 的第一步用 [LOAD] 讀，來回問很多次的 Phase 再讀一次
- 某幾個 Phase 用得到的：每個用到的 Phase 都用 [LOAD] 讀
- 某種情況才用得到的：縮排在那個 [IF] 或選項裡

## 存在哪裡

- 這個 skill 自己的規定：直接放 `rules/`，不開子資料夾
- 暫時檔案：放 `skill-temp/{{skill_name}}/`，最後要 [DELETE]
- 給其他 skill 用的產物：專案規定過位置的照專案的，沒有的，存和讀都用 `skill-output/{{skill_name}}/{{topic}}.md`
- 同一個 plugin 好幾個 skill 都要的規定，包含憲法：只放一份在 plugin 的 `shared-rules/`，用 `${CLAUDE_PLUGIN_ROOT}/shared-rules/` 開頭的位置讀
- 不在 plugin 裡的憲法：放 `rules/shared/constitution.md`，每個 skill 各一份

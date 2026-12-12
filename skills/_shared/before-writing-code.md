# 寫 code 前

所有寫 code 的 skill（`specforge:implement`、`specforge:bdd`）共用這一份。

1. 讀 `specs/truth/techstack.md`。
2. 各端的規範在專案的 `.claude/rules/`：碰到該端的檔案時 Claude Code 會自動載入，不必另外全讀。`.claude/constitution/` 存在時才讀；與規範衝突時以憲法為準。
3. 用到函式庫、框架、SDK 或 CLI 時，以 Context7 查**專案鎖定的那個版本**的文件，不查最新版；版本清單在哪，`techstack.md` 有寫。

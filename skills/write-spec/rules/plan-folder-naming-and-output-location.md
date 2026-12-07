# Rule 1 - `new` 模式每次都建立新的 plan package

- Level: `MUST`
- `new` 模式在 `specs/plans/` 下建立新的 `NNN-<slug>`，`NNN` 為現有最大編號加一，不得覆寫既有 package。
- 即使需求是修改或刪除既有行為也建立新 package，讓舊 plan 保持歷史。例：修改配對規則 → `specs/plans/004-change-match-rule/`，而不是回頭改 `001-online-pvp-1a2b/`。
- 只有 `revise` 模式可改寫既有 plan，範圍見 `rules/revise-mode-writeback-and-cleanup.md`。

# Rule 2 - `write-spec` 只寫 plan artifacts

- Level: `MUST`
- 只能寫入 `spec.md`、`checklists/requirements.md`，以及 `new` 模式初始化的 `truth-delta.md`。
- 不得新增、修改或刪除 `specs/truth/**`。涉及既有 truth 的需求，在 spec 中描述預期的新增／修改／刪除意圖，實際 truth 變更交給 truth owner skill。

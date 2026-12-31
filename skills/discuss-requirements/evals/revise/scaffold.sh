#!/usr/bin/env bash
# 第 001 輪審過了，也做了一半：tasks.md 還有沒打勾的。
set -euo pipefail
from="$(dirname "${BASH_SOURCE[0]}")/../todo-project/specs"
cp -r "$from" .
mkdir -p specs/truth/features
cp specs/plans/001-todo-list/acceptance/*.feature specs/truth/features/
cat > specs/plans/001-todo-list/tasks.md <<'MD'
# 個人待辦清單

- [x] core/global
- [x] core/add-todo
- [x] core/view-todos
- [ ] core/complete-todo
- [ ] core/delete-todo
- [ ] `just check` 全綠、已 commit
MD

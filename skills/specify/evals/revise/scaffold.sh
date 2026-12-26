#!/usr/bin/env bash
# 第 001 輪審過了，也做了一半：tasks.md 還有沒打勾的。
set -euo pipefail
from="$(dirname "${BASH_SOURCE[0]}")/../todo-project/specs"
cp -r "$from" .
mkdir -p specs/truth/features/core/todos
cp specs/plans/001-todo-list/acceptance/*.feature specs/truth/features/core/todos/
cat > specs/plans/001-todo-list/tasks.md <<'MD'
# 個人待辦清單

- [x] core/todos/global.feature
- [x] core/todos/add-todo.feature
- [x] core/todos/view-todos.feature
- [ ] core/todos/complete-todo.feature
- [ ] core/todos/delete-todo.feature
- [ ] `just check` 全綠、已 commit
MD

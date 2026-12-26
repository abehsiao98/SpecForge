#!/usr/bin/env bash
# 第 001 輪已經做完：tasks.md 全部打勾。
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
- [x] core/todos/complete-todo.feature
- [x] core/todos/delete-todo.feature
- [x] `just check` 全綠、已 commit
MD

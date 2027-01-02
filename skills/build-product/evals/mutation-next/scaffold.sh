#!/usr/bin/env bash
# 「新增待辦」剛重構完的產品專案：下一件是突變測試，還沒輪到「刪除待辦」。
set -euo pipefail
cp -r "$(dirname "${BASH_SOURCE[0]}")/../todo-project/." .
bash "$(dirname "${BASH_SOURCE[0]}")/../refactor-next/scaffold.sh"
sed -i -e 's|^- \[ \] 重構 core/todo-creation$|- [x] 重構 core/todo-creation\n- [ ] 突變測試 core/todo-creation|' specs/plans/001-todo-list/tasks.md

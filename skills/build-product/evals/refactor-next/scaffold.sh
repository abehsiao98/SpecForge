#!/usr/bin/env bash
# 做到一半：第一個 feature 剛變綠，還沒重構，第二個 feature 還沒做。
set -euo pipefail
cp -r "$(dirname "${BASH_SOURCE[0]}")/../todo-project/specs" .
tasks=specs/plans/001-todo-list/tasks.md
sed -i -e '/^- \[x\] core\/todos\/todo-creation$/a - [ ] 重構 core/todos/todo-creation' \
  -e '/todo-viewing$\|todo-completion$\|todo-deletion$\|web\|畫面：\|全部檢查/s/^- \[x\]/- [ ]/' "$tasks"

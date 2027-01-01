#!/usr/bin/env bash
# 規格都好了、還沒寫綁定的產品專案。
set -euo pipefail
cp -r "$(dirname "${BASH_SOURCE[0]}")/../library-project/." .
for feature in specs/plans/001-library/acceptance/borrowing.feature specs/truth/features/borrowing.feature; do
  cat >> "$feature" <<'EOF'

  Rule: 借書要填借書的人

    Example: 沒填名字就借
      Given 書 "小王子" 還有 1 本
      When 有人沒填名字就借 "小王子"
      Then 看到錯誤提示 "請填借書的人"
      And 書 "小王子" 剩 1 本
EOF
done
rm specs/truth/features/bindings.yaml specs/truth/features/borrowing.ai.feature
sed -i 's/^- \[x\] 綁定$/- [ ] 綁定/' specs/plans/001-library/tasks.md

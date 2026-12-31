#!/usr/bin/env bash
# 規格都好了、還沒寫綁定的產品專案。
set -euo pipefail
cp -r "$(dirname "${BASH_SOURCE[0]}")/../library-project/." .
rm specs/truth/features/bindings.yaml specs/truth/features/borrowing.ai.feature
sed -i 's/^- \[x\] 綁定$/- [ ] 綁定/' specs/plans/001-library/tasks.md

#!/usr/bin/env bash
# 剛建好的專案：技術已經定好，還沒有任何一輪。
set -euo pipefail
from="$(dirname "${BASH_SOURCE[0]}")/../todo-project/specs"
mkdir -p specs/truth specs/plans
cp "$from/truth/techstack.md" specs/truth/

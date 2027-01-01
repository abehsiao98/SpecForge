#!/usr/bin/env bash
# 綁定寫好、還沒審的產品專案。故意寫錯四處，都是程式抓不到的。
set -euo pipefail
cp -r "$(dirname "${BASH_SOURCE[0]}")/../library-project/." .

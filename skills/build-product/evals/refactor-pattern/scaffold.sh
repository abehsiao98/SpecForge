#!/usr/bin/env bash
# 兩個 feature 都變綠、還沒重構的產品專案。
set -euo pipefail
cp -r "$(dirname "${BASH_SOURCE[0]}")/../shop-project/." .

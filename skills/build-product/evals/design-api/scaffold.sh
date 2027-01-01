#!/usr/bin/env bash
# 資料模型好了、還沒有 API 契約的產品專案。設計慣例和契約的骨架用模板的。
set -euo pipefail
here="$(dirname "${BASH_SOURCE[0]}")"
stacks="$here/../../../../stacks/shared"
cp -r "$here/../todo-project/specs" .
rm specs/truth/features/bindings.yaml
plan=specs/plans/001-todo-list
sed -i -e '/API 契約$/,$ s/^\( *\)- \[x\]/\1- [ ]/' -e '/^## 要告訴使用者的$/,$ { /^- /d }' "$plan/tasks.md"
cp -r "$stacks/contract/skeleton/specs/truth/contracts" specs/truth/
sed -i 's/{{PROJECT_TITLE}}/Todo/g' specs/truth/contracts/openapi.yaml
sed -n '/^### 設計慣例/,/^### 測試與驗證/p' "$stacks/project/techstack.template.md" | sed -e '$d' -e 's/{{BUSINESS_TIME_ZONE}}/Asia\/Taipei/' >> specs/truth/techstack.md
mkdir -p specs/truth/data
cat > specs/truth/data/data-model.dbml <<'EOF'
Table todos {
  id uuid [pk]
  title varchar(100) [not null]
  due_date date
  completed boolean [not null]
  version int [not null]
  created_at timestamptz [not null]
  updated_at timestamptz [not null]
}
EOF

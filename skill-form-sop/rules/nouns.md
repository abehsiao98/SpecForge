# 標籤定義

## 舊 skill

- [OLD_SKILL]：使用者要改的舊 skill，一次可以有好幾個
- [OLD_RULES]：舊規則的清單，照概念分組，存在 `skill-temp/{{job_name}}/old-rules.md`

## 新 skill

- [OUTPUT]：最後交給使用者的東西
- [REQUIREMENTS]：需求單，存在 `skill-temp/{{job_name}}/requirements.md`
- [EXAMPLE]：一份真實的輸入，和使用者滿意的成品，寫在 [REQUIREMENTS] 裡
- [DESIGN]：新 skill 的設計，存在 `skill-temp/{{job_name}}/design.md`

## 變數

- `{{job_name}}`：這次工作的名稱，做一個 skill 就用它的名稱，做好幾個就用 plugin 或那一組的名稱
- `{{skill_path}}`：新 skill 的資料夾，做好幾個時每個都要做

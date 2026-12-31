# 001-todo-list 做到哪裡

起點：6271ee9

## 要做的

- [x] 資料模型
- [x] API 契約
- [x] 確認結構變更
  - [x] 使用者同意新增資料表 `todos`
- [x] 綁定
- [x] 審綁定
- [x] 接上資料模型和契約
- [x] core 先紅
- [x] core/global
- [x] core/todo-completion
- [x] core/todo-creation
- [x] core/todo-deletion
- [x] core/todo-viewing
- [x] web 先紅
- [x] web/global
- [x] web/todo-completion
- [x] web/todo-creation
- [x] web/todo-deletion
- [x] web/todo-viewing
- [x] 畫面：index.html
- [x] 全部檢查和 commit

## 要告訴使用者的

- 進度另外讀：清單一次最多給 100 筆，從清單算會少算，風險是多一次讀取
- 清單一頁一頁讀到完：審過的規則要顯示全部，風險是幾千筆時第一次打開會變慢
- 還沒讀到進度時先不顯示數字：避免先看到 0 再跳成真的數字

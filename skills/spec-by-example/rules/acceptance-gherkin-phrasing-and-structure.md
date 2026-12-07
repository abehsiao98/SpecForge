# Rule 1 - 只產總驗收層 Gherkin

- Level: `MUST`
- 產物是 plan package 內的 `features/acceptance/*.feature`。此階段不拆 `frontend` / `backend`，不產出 `dsl.md`，句子只表達 PM 要確認的驗收流程與業務結果，不混入實作層設計。

# Rule 2 - 每個 `Example` 盡量只驗一條 `Rule`

- Level: `MUST`
- 每個 `Example` 盡量只驗一條 `Rule`，讓粗看的讀者一眼看出這個 Example 在驗什麼。
- 同一條 `Rule` 的正常與拒絕結果可放在同一個 `Example`；不必為同一規則的不同結果各拆一個。
- 一個 `Example` 同時驗到兩條以上不相干的規則時，拆成各自 `Rule` 下的 `Example`。

## Good Example

一條 `Rule`（限量商品庫存只保留給先送出訂單者），一個 `Example` 涵蓋正常與拒絕：

```gherkin
Rule: 限量商品的庫存必須保留給先送出訂單的會員

  Example: 先下單的會員保留到庫存，後下單的會員被拒絕
    Given "Alice" 的購物車中有 2 雙限量球鞋
    And "Bob" 的購物車中有 1 雙限量球鞋
    When "Alice" 確認送出訂單
    Then 系統建立一筆待付款訂單給 "Alice"
    When "Bob" 嘗試確認送出訂單
    Then 這次操作被拒絕
```

## Bad Example

一個 `Example` 同時驗庫存保留、折扣碼與運費三條不相干的規則，讀者看不出它在驗什麼：

```gherkin
Example: 下單後庫存被保留、套用折扣碼並免運
  When "Alice" 確認送出訂單
  Then 系統建立一筆待付款訂單給 "Alice"
  When "Alice" 套用折扣碼 "SPORT200"
  Then 訂單折抵為 200
  And 運費為 0
```

# Rule 3 - Gherkin 句型只講業務語意

- Level: `MUST`
- step 中不暴露 API、HTTP method、資料表、selector、fixture 名稱等技術細節；PM、需求方與測試作者不需理解實作就能讀懂。
- 例：寫 `When "Alice" 套用折扣碼 "SPORT200"`，不寫 `前端呼叫 POST /api/orders/apply-coupon`。

# Rule 4 - `Feature` / `Rule` / `Example` 依驗收面向切分

- Level: `SHOULD`
- `Feature` 聚焦單一 PM 關心的驗收主題；`Rule` 保持原子，`Example` 標題若聽起來像另一條規則，就拆出新的 `Rule` 或 feature file。
- `Example` 標題描述資料情境或變種，不重複 `Rule` 名稱。

# Rule 5 - `Background` 只在多個 Example 真正共用測試語意時保留

- Level: `MUST`
- `Background` 不是預設起手式；單一 `Example` 的 feature 直接從 `Rule` / `Example` 起手。
- 只有多個 `Example` 共用同一段帶測試語意的步驟、抽出後讓每個 Example 更短更清楚時才保留。
- 不可把 `spec.md` 已知規則、產品世界觀或功能介紹塞進 `Background`；抽出後反而要來回跳讀時，改回各自的 `Given` / `And`。

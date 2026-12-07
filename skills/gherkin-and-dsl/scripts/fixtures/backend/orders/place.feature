Feature: place order
  Scenario: place
    Given 使用者已登入
    When 我建立訂單 "book"
    And 輸入 a|b
    Then 回應狀態碼為 201
    And 我看到不存在的頁面

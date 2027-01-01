Feature: 探測項目

  Rule: 新增的項目照填的存下來，一開始是啟用中

    Example: 單獨打開一筆
      Given 清單有啟用中的項目 "甲"
      When 小明打開項目 "甲"
      Then 打開的是項目 "甲"

    Example: 數一共有幾筆
      Given 清單有啟用中的項目 "甲"
      And 清單有已封存的項目 "乙"
      When 小明看一共有幾筆
      Then 一共有 2 筆

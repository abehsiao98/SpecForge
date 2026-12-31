Feature: 借書

  Rule: 還有庫存才能借，借了就少一本

    Example: 同一本書借第二次
      Given 書 "小王子" 還有 2 本
      And 小明借了 "小王子"
      When 小明借 "小王子"
      Then 小明看到錯誤提示 "你已經借了這本書"
      And 書 "小王子" 剩 2 本

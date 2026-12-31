Feature: 借書

  Rule: 還有庫存才能借，借了就少一本

    Example: 剩 2 本時借走 1 本
      Given 書 "小王子" 還有 2 本
      When 小明借 "小王子"
      Then 小明的借閱清單有 "小王子"
      And 書 "小王子" 剩 1 本

    Example: 已經借光
      Given 書 "小王子" 還有 0 本
      When 小明借 "小王子"
      Then 小明看到錯誤提示 "這本書已經借完了"
      And 書 "小王子" 剩 0 本

  Rule: 還書之後，那本書從借閱清單消失，庫存多一本

    Example: 還掉借的書
      Given 書 "小王子" 還有 1 本
      And 小明借了 "小王子"
      And 小明正在看借閱清單
      When 小明還 "小王子"
      Then 小明的借閱清單沒有 "小王子"
      And 書 "小王子" 剩 2 本

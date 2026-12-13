Feature: App Smoke Test

  Scenario: 首頁可以開啟並顯示標題
    Given the app is running
    When I navigate to "/"
    Then I should see a level 1 heading

  Scenario: 網頁從瀏覽器呼叫得到後端
    Given the app is running
    When I navigate to "/backend-status"
    Then I should see the backend status "ok"

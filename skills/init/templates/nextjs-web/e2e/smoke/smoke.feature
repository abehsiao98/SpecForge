Feature: App Smoke Test

  Scenario: 首頁可以開啟並顯示標題
    Given the app is running
    When I navigate to "/"
    Then I should see a level 1 heading

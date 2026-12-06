Feature: App Smoke Test

  Scenario: 未登入訪問首頁被導向登入頁
    Given the app is running
    When I navigate to "/"
    Then the page should redirect to "/login"

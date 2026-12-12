Feature: Health Check

  Scenario: Health endpoint returns 200
    Given the server is running
    When I send a GET request to "/health"
    Then the response status should be 200
    And the response body should contain "ok"

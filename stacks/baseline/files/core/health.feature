Feature: Health Check

  Scenario: Health endpoint returns 200
    Given the server is running
    When I send a GET request to "/health"
    Then the response status should be 200
    And the response body should contain "ok"

  Scenario: Readiness endpoint returns 200 while the database answers
    Given the server is running
    When I send a GET request to "/health/ready"
    Then the response status should be 200
    And the response body should contain "ok"

  Scenario: Readiness endpoint returns 503 while the database cannot be reached
    When I send a GET request to "/health/ready" while the database cannot be reached
    Then the response status should be 503
    And the response should be a problem with type "https://tools.ietf.org/html/rfc9110#section-15.6.4" and title "Service Unavailable"

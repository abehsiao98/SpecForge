Feature: Security baseline

  Every core answers with the same Tier 1 protections (security.md §0): the security headers on
  success and error responses, an RFC 9457 ProblemDetails body for an unknown route, CORS for the
  allowed origin only, and a 413 for a body declared larger than 1 MiB. The same sentences run on
  every core stack.

  Scenario Outline: Responses carry the security headers
    Given the server is running
    When I send a GET request to "<path>"
    Then the response status should be <status>
    And the response should carry these headers:
      | name                              | value                                      |
      | X-Content-Type-Options            | nosniff                                    |
      | X-Frame-Options                   | DENY                                       |
      | X-XSS-Protection                  | 0                                          |
      | Referrer-Policy                   | strict-origin-when-cross-origin            |
      | Permissions-Policy                | camera=(), microphone=(), geolocation=()   |
      | X-Permitted-Cross-Domain-Policies | none                                       |
      | Content-Security-Policy           | default-src 'none'; frame-ancestors 'none' |

    Examples:
      | path           | status |
      | /health        | 200    |
      | /no-such-route | 404    |

  Scenario: An unknown route answers with ProblemDetails
    Given the server is running
    When I send a GET request to "/no-such-route"
    Then the response status should be 404
    And the response should be a problem with type "https://tools.ietf.org/html/rfc9110#section-15.5.5" and title "Not Found"

  Scenario: A body declared larger than 1 MiB is refused, whatever the route
    Given the server is running
    When I send a POST request to "/no-such-route" with a body of 1048577 bytes
    Then the response status should be 413
    And the response should be a problem with type "https://tools.ietf.org/html/rfc9110#section-15.5.14" and title "Content Too Large"

  Scenario Outline: Only the allowed origin may read responses
    Given the server is running
    When I send a GET request to "<path>" from origin "http://localhost:3000"
    Then the response header "Access-Control-Allow-Origin" should be "http://localhost:3000"
    When I send a GET request to "<path>" from origin "http://evil.example"
    Then the response should not have the header "Access-Control-Allow-Origin"

    Examples:
      | path           |
      | /health        |
      | /no-such-route |

Feature: Security baseline

  Every core answers with the same Tier 1 protections (security.md §0): the security headers and
  `Cache-Control: no-store` on success and error responses, a trace id of its own in `X-Request-Id`,
  an RFC 9457 ProblemDetails body (with a `detail` and the same trace id) for an unknown route, CORS
  for the allowed origin only, a 413 for a body declared larger than 1 MiB, and a 409 that names no
  index and no value for a write that breaks a unique index or a foreign key, removing a row another
  refers to included. The same sentences run on every core stack.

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
      | Cache-Control                     | no-store                                   |
    And the response header "X-Request-Id" should be a trace id

    Examples:
      | path           | status |
      | /health        | 200    |
      | /no-such-route | 404    |

  Scenario: An unknown route answers with ProblemDetails
    Given the server is running
    When I send a GET request to "/no-such-route"
    Then the response status should be 404
    And the response should be a problem with type "https://tools.ietf.org/html/rfc9110#section-15.5.5" and title "Not Found"
    And the problem detail should be "找不到要求的資源。"

  Scenario: A refusal is a ProblemDetails, whatever format the caller asks for
    Given the server is running
    When I send a GET request to "/no-such-route" that accepts only "application/xml"
    Then the response status should be 404
    And the problem detail should be "找不到要求的資源。"

  Scenario: A client cannot choose the trace id
    Given the server is running
    When I send a GET request to "/no-such-route" with the trace id "0af7651916cd43dd8448eb211c80319c" in a traceparent header
    Then the response should be a problem with type "https://tools.ietf.org/html/rfc9110#section-15.5.5" and title "Not Found"
    And the response header "X-Request-Id" should not be "0af7651916cd43dd8448eb211c80319c"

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

  Scenario: A repeated value in a unique index answers 409 that names the field
    Given a probe table whose unique index reports conflicts on the request field "code"
    When I add two probe rows with the same code
    Then the response status should be 409
    And the response should be a problem with type "https://tools.ietf.org/html/rfc9110#section-15.5.10" and title "Conflict"
    And the problem should list the field "code"
    And the response should name no table, index or value

  Scenario: A row that refers to a missing row answers 409
    Given a probe table whose unique index reports conflicts on the request field "code"
    When I add a probe row whose parent does not exist
    Then the response status should be 409
    And the response should be a problem with type "https://tools.ietf.org/html/rfc9110#section-15.5.10" and title "Conflict"
    And the problem should list no field
    And the response should name no table, index or value

  Scenario: Removing a row that another row refers to answers 409
    Given a probe table whose unique index reports conflicts on the request field "code"
    When I remove a probe row that another probe row refers to
    Then the response status should be 409
    And the response should be a problem with type "https://tools.ietf.org/html/rfc9110#section-15.5.10" and title "Conflict"
    And the problem should list no field
    And the response should name no table, index or value

Feature: Login

  The core checks who is asking and never lets a stranger in by mistake: every API needs a valid token
  but those the contract opens to everyone, and one missing from the contract needs it too. The core only
  checks tokens; what issues them comes with the real login. A route of the test's own, which the contract
  does not have, stands in for a business API. The same sentences run on every core stack.

  Background:
    Given an API the contract does not open to everyone

  Scenario: A valid token is let in, and the API knows whose it is
    When I call it with a valid token of "user-4711"
    Then the response status should be 200
    And the response body should contain "user-4711"

  Scenario Outline: Anything else is answered 401
    When I call it with <token>
    Then the response status should be 401
    And the response should be a problem with type "https://tools.ietf.org/html/rfc9110#section-15.5.2" and title "Unauthorized"
    And the problem detail should be "請先登入。"
    And the response header "WWW-Authenticate" should be "Bearer"

    Examples:
      | token                                 |
      | no token                              |
      | a token signed with another key       |
      | a token changed after it was signed   |
      | a token that is not signed            |
      | a token issued by another system      |
      | a token meant for another system      |
      | a token that has just expired         |
      | a token that never expires            |
      | a token that names no user            |

  Scenario: Production does not take the key everyone can read in the code
    Given the core runs in production without a login key
    When I call it with a valid token of "user-4711"
    Then the response status should be 401
    And the core should refuse to start in production with the development login key, naming "JWT_KEY"

  Scenario: A user who may not do it is answered 403
    When I call it as a user who may not do it
    Then the response status should be 403
    And the response should be a problem with type "https://tools.ietf.org/html/rfc9110#section-15.5.4" and title "Forbidden"
    And the problem detail should be "只有主管可以做這個操作。"

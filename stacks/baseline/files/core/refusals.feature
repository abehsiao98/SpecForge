Feature: Refused changes

  A change that is refused halfway leaves nothing behind: what its transaction wrote before the refusal
  is undone, and the user still gets the reason. A probe table of the test's own stands in for a business
  table. The same sentences run on every core stack.

  Background:
    Given a probe table with times and a version
    And 現在時間是 "2026-03-01 09:00"

  Scenario: A transaction that ends well keeps what it wrote
    When I add a probe row named "first" in a transaction
    Then the response status should be 204
    And the probe row should be named "first", added at "2026-03-01 09:00", changed at "2026-03-01 09:00", at version 1

  Scenario: A transaction that is refused keeps nothing
    When I add a probe row named "first" in a transaction that is then refused
    Then the response status should be 409
    And the response should be a problem with type "https://tools.ietf.org/html/rfc9110#section-15.5.10" and title "Conflict"
    And the problem detail should be "庫存不足"
    And no probe row should be stored

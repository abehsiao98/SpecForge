Feature: Row times and versions

  The core fills each row's created_at and updated_at from its clock and moves the row's version on
  with every update, so no slice writes them (techstack.md 設計慣例); an update that brings a version
  the row has moved past answers 409 and changes nothing. An update brings the whole row back, as a
  client may, its key and times included: they stay the row's own. An update that changes none of
  the row's own columns moves its version on too: its child rows ride on it, so a second client that
  read the same version gets 409. An update of many rows at once does the same. A probe table of the
  test's own stands in for a business table. The same sentences run on every core stack.

  Background:
    Given a probe table with times and a version

  Scenario: A new row takes the clock's time and version 1
    Given 現在時間是 "2026-03-01 09:00"
    When I add a probe row named "first"
    Then the response status should be 204
    And the probe row should be named "first", added at "2026-03-01 09:00", changed at "2026-03-01 09:00", at version 1

  Scenario: An update moves the change time and the version on
    Given 現在時間是 "2026-03-01 09:00"
    And I add a probe row named "first"
    And 現在時間是 "2026-03-01 10:15"
    When I rename the probe row to "second", bringing version 1
    Then the response status should be 204
    And the probe row should be named "second", added at "2026-03-01 09:00", changed at "2026-03-01 10:15", at version 2

  Scenario: An update that changes none of the row's own columns still moves its version on
    Given 現在時間是 "2026-03-01 09:00"
    And I add a probe row named "first"
    And 現在時間是 "2026-03-01 10:15"
    When I rename the probe row to "first", bringing version 1
    Then the response status should be 204
    And the probe row should be named "first", added at "2026-03-01 09:00", changed at "2026-03-01 10:15", at version 2

  Scenario: An update that brings an old version answers 409 and changes nothing
    Given 現在時間是 "2026-03-01 09:00"
    And I add a probe row named "first"
    And I rename the probe row to "second", bringing version 1
    And 現在時間是 "2026-03-01 10:15"
    When I rename the probe row to "third", bringing version 1
    Then the response status should be 409
    And the response should be a problem with type "https://tools.ietf.org/html/rfc9110#section-15.5.10" and title "Conflict"
    And the problem detail should be "資料已被其他人修改，請重新整理後再試。"
    And the probe row should be named "second", added at "2026-03-01 09:00", changed at "2026-03-01 09:00", at version 2

  Scenario: An update of many rows moves their change times and versions on
    Given 現在時間是 "2026-03-01 09:00"
    And I add a probe row named "first"
    And I add a probe row named "second"
    And 現在時間是 "2026-03-02 08:00"
    When I rename every probe row to "renamed" at once
    Then the response status should be 204
    And every probe row should be named "renamed", changed at "2026-03-02 08:00", at version 2

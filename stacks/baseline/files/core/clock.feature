Feature: Clock

  "Today" is the date in the business time zone (techstack.md), not the server's. Both times below
  fall on the same day there, whichever zone that is; a "today" read in a time zone more than half an
  hour off gets one of them wrong.

  Scenario Outline: Today is the date in the business time zone
    Given 現在時間是 "<now>"
    Then today's date in the business time zone should be "2026-01-31"

    Examples:
      | now              |
      | 2026-01-31 00:30 |
      | 2026-01-31 23:30 |

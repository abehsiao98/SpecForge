Feature: Data conventions

  Every table the migrations make keeps the data conventions (techstack.md 設計慣例), checked on the
  migrated test database, so a table /build-product adds is checked once its migration exists. Every schema
  is checked but the database's own and the tests' probes (named *_probe); tables whose names start
  with "__" (the migration history) are not data, and a view is no table. The same sentences run on
  every core stack.

  Scenario: Every table records when each row was added and last changed
    Then every table should have "created_at" and "updated_at" as required times with a time zone and no default

  Scenario: No time is stored without its time zone
    Then no column should hold a time without a time zone

  Scenario: Every version is a required integer with no default
    Then every "version" column should be a required integer with no default

  Scenario: Every foreign key has an index
    Then every foreign key should have an index that starts with its columns

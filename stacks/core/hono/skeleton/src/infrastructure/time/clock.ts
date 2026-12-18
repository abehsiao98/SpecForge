import { BUSINESS_TIME_ZONE } from '../../config.ts'

// Business code reads the time only from deps.clock (lint bans the system's in features and domain),
// so the tests can set it.
export type Clock = {
  readonly now: () => Date
  // Today's date in the business time zone (YYYY-MM-DD), not the server's.
  readonly today: () => string
}

export const createClock = (now: () => Date): Clock => ({
  now,
  today: () =>
    Temporal.Instant.fromEpochMilliseconds(now().getTime())
      .toZonedDateTimeISO(BUSINESS_TIME_ZONE)
      .toPlainDate()
      .toString(),
})

export const systemClock = createClock(() => new Date())

import { Given } from '@cucumber/cucumber'
import { BUSINESS_TIME_ZONE } from '../../src/config.ts'
import type { AppWorld } from './world.ts'

// That minute in the business time zone.
Given(/^現在時間是 "(\d{4}-\d{2}-\d{2} \d{2}:\d{2})"$/, function (this: AppWorld, local: string) {
  this.now = Temporal.PlainDateTime.from(local).toZonedDateTime(BUSINESS_TIME_ZONE).toInstant()
})

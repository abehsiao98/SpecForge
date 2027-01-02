import { BUSINESS_TIME_ZONE, IS_BUILDING } from './config'

// Times are shown and read in the business's time zone, never the browser's or the server's: the two
// would print different ones, and React would report it only once deployed. A date alone stays the
// text it is.

const partsOf = (moment: Date): Readonly<Record<string, string>> =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: BUSINESS_TIME_ZONE,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(moment)
      .map(({ type, value }) => [type, value]),
  )

// 2026-03-10T18:00, as <input type="datetime-local"> shows it.
export const toLocalTime = (iso: string): string => {
  const { year = '', month = '', day = '', hour = '', minute = '' } = partsOf(new Date(iso))
  return `${year}-${month}-${day}T${hour}:${minute}`
}

// As zh-TW writes it: 2026/3/10 18:00. Other parts can be asked for, such as { month: 'long' }.
export const showTime = (iso: string, parts?: Intl.DateTimeFormatOptions): string =>
  new Intl.DateTimeFormat('zh-TW', {
    hourCycle: 'h23',
    ...(parts ?? {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    timeZone: BUSINESS_TIME_ZONE,
  })
    .format(new Date(iso))
    // Node and the browsers put different spaces in it.
    .replaceAll(/\s/g, ' ')

// 2026-03-10, the business's day.
export const today = (): string => {
  // Every visitor would be shown the day of the build.
  if (IS_BUILDING) throw new Error('A page that prints today starts with: await connection()')
  return toLocalTime(new Date().toISOString()).slice(0, 10)
}

const wallClock = (moment: number): number => {
  const { year, month, day, hour, minute, second } = partsOf(new Date(moment))
  return Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  )
}

// What the user typed (2026-03-10T18:00), as the moment the core takes; empty, undefined. before: what
// the field started from, given back untouched: it may have seconds, or be the second 01:30 of the
// night the clock goes back.
export const toMoment = (local: string, before?: string | null): string | undefined => {
  if (local === '') return undefined
  if (typeof before === 'string' && toLocalTime(before) === local) return before
  const typed = Date.parse(`${local}Z`)
  // The schema refuses it.
  if (Number.isNaN(typed)) return local
  // Twice: the first guess may fall on the other side of a change to or from summer time.
  const guess = typed - (wallClock(typed) - typed)
  return new Date(guess - (wallClock(guess) - typed)).toISOString()
}

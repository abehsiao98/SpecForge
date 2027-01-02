// A time the business says, such as 2026-03-10 09:00, as the moment it is.
export const momentOf = (local: string, timeZone: string): string =>
  Temporal.PlainDateTime.from(local.replace(' ', 'T'))
    .toZonedDateTime(timeZone)
    .toInstant()
    .toString()

// One moment has several spellings (…00Z, …00.000Z, …08:00+08:00), and each core has its own.
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/
export const withMoments = (node: unknown): unknown => {
  if (typeof node === 'string') return MOMENT.test(node) ? new Date(node).toISOString() : node
  if (Array.isArray(node)) return node.map(withMoments)
  if (typeof node !== 'object' || node === null) return node
  return Object.fromEntries(Object.entries(node).map(([name, one]) => [name, withMoments(one)]))
}

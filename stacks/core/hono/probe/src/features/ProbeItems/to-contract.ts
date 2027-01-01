import type { probeItems } from '../../infrastructure/db/schema/index.ts'

// What the contract has that the row does not: an object that may be null, and a list of text.
export const toContract = (row: typeof probeItems.$inferSelect) => ({
  ...row,
  reminder: row.remindAt === null ? null : { at: row.remindAt },
  lineNames: row.lines.map(({ name }) => name),
})

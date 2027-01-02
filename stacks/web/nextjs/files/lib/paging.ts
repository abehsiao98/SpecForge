// A list's page and filters are in the address, as the server and the back button read them there.

export type SearchParams = Promise<Readonly<Record<string, string | readonly string[] | undefined>>>

export const PAGE_SIZE = 20

const typed = (text: string): unknown => {
  if (text === 'true' || text === 'false') return text === 'true'
  return text.trim() === '' ? text : Number(text)
}

// The value as the contract's schema takes it, which may be a number, a boolean or a list; an address
// anyone can type may hold anything else.
export const choiceIn = <T>(
  schema: {
    readonly safeParse: (value: unknown) => {
      readonly success: boolean
      readonly data?: T | undefined
    }
  },
  value: unknown,
): T | undefined => {
  const readings = typeof value === 'string' ? [value, typed(value), [value]] : [value]
  return readings.map((one) => schema.safeParse(one)).find(({ success }) => success)?.data
}

const LAST = 100_000
export const pageIn = (value: unknown): number => {
  const page = Number(value)
  return Number.isInteger(page) && page >= 1 && page <= LAST ? page : 1
}

export const paged = (page: number): { readonly limit: number; readonly offset: number } => ({
  limit: PAGE_SIZE,
  offset: (page - 1) * PAGE_SIZE,
})

type Choice = string | number | boolean | readonly string[] | undefined

// ?status=active&page=2, without what is not chosen and without the first page.
export const queryOf = (chosen: Readonly<Record<string, Choice>>): string => {
  const kept = Object.entries(chosen).flatMap(([name, value]) =>
    value === undefined || value === '' || (name === 'page' && value === 1)
      ? []
      : [value].flat().map((one) => [name, String(one)]),
  )
  const query = new URLSearchParams(kept).toString()
  return query === '' ? '' : `?${query}`
}

// The first, the last and those around this one; undefined is a gap.
export const shownPages = (page: number, last: number): readonly (number | undefined)[] => {
  const near = [1, page - 1, page, page + 1, last].filter((one) => one >= 1 && one <= last)
  const pages = [...new Set(near)].toSorted((a, b) => a - b)
  return pages.flatMap((one, i) => {
    const before = pages[i - 1]
    return before !== undefined && one - before > 1 ? [undefined, one] : [one]
  })
}

// What tells a core that asks the database too much from one that does it right: kept apart from the
// asking, so that it can be tried without a database.

export type Asked = { readonly query: string; readonly calls: number; readonly rows: number }

// A read may well ask one question more once there is something to ask about, or read the same row
// before and after it saves. Only one question asked again and again is a loop.
const AGAIN = 5
const SEVERAL = 3

const arraysIn = (node: unknown): readonly (readonly unknown[])[] => {
  if (typeof node !== 'object' || node === null) return []
  return [...(Array.isArray(node) ? [node] : []), ...Object.values(node).flatMap(arraysIn)]
}
const itemsIn = (body: unknown): number =>
  arraysIn(body).reduce((sum, list) => sum + list.length, 0)

// The question asked that much more often of more data.
export const askedAgain = (few: readonly Asked[], many: readonly Asked[]): Asked | undefined => {
  const before = new Map(few.map(({ query, calls }) => [query, calls]))
  return many.find(({ query, calls }) => calls - (before.get(query) ?? 0) >= AGAIN)
}

// The question one request asked for each thing it was sent.
export const askedForEach = (body: unknown, asked: readonly Asked[]): Asked | undefined => {
  const most = Math.max(0, ...arraysIn(body).map((list) => list.length))
  const limit = most >= SEVERAL ? most : Math.max(AGAIN, most)
  return asked.find(({ calls }) => calls >= limit)
}

const rowsOf = (asked: readonly Asked[]): number => asked.reduce((sum, one) => sum + one.rows, 0)

type Seen = { readonly body: unknown; readonly asked: readonly Asked[] }

// How many rows more it read than it answered more.
export const readInVain = (few: Seen, many: Seen): number =>
  rowsOf(many.asked) - rowsOf(few.asked) - (itemsIn(many.body) - itemsIn(few.body))

// The columns a filter compares with a value. Of two columns, <>, a search inside a text, a function
// of a column or one condition OR another, no plain index helps.
export const comparedIn = (filter: string): readonly string[] =>
  filter.includes(' OR ')
    ? []
    : [
        ...filter.matchAll(
          /(?<!\w)\(\(?(\w+)\)?(?:::[\w ]+)? (?:=|>=?|<=?) (?:ANY )?\(?(?:\$\d|'|-?\d)/g,
        ),
      ].map(([, name = '']) => name)

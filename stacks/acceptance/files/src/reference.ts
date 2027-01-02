// todos[title=買牛奶].id: the row, or one of its values. Several columns pick it as [a=1][b=2], and a value
// may be another row's: loans[book_id=books[title=小王子].id].
export type Reference = {
  readonly table: string
  readonly where: readonly (readonly [column: string, value: string])[]
  readonly column?: string
}

// Where the bracket that opens the text closes, past the pairs inside it.
const closing = (text: string): number => {
  let depth = 0
  for (let at = 0; at < text.length; at += 1) {
    const letter = text.charAt(at)
    if (letter === '[') depth += 1
    if (letter === ']') depth -= 1
    if (depth === 0) return at
  }
  return -1
}

export const referenceOf = (text: string): Reference | undefined => {
  const [, table, inside, column] = /^(\w+)(\[\w+=.*\])(?:\.(\w+))?$/su.exec(text) ?? []
  if (table === undefined || inside === undefined) return undefined
  const where: (readonly [string, string])[] = []
  for (let rest = inside; rest !== ''; ) {
    const end = closing(rest)
    const [, name, value] = /^(\w+)=(.*)$/su.exec(rest.slice(1, end)) ?? []
    if (end < 0 || name === undefined || value === undefined) return undefined
    where.push([name, value])
    rest = rest.slice(end + 1)
  }
  return { table, where, ...(column === undefined ? {} : { column }) }
}

// With a ? after it, it may also not happen: the row is there already, or the value is the same.
export type Change = { readonly mayStay: boolean } & (
  | { readonly kind: 'add'; readonly table: string }
  | { readonly kind: 'delete'; readonly row: Reference }
  | { readonly kind: 'change'; readonly row: Reference }
)

export const changeOf = (text: string): Change => {
  const mayStay = text.endsWith('?')
  const told = mayStay ? text.slice(0, -1) : text
  const added = /^\+(\w+)$/.exec(told)?.[1]
  if (added !== undefined) return { kind: 'add', table: added, mayStay }
  const isGone = told.startsWith('-')
  const row = referenceOf(told.replace(/^-/, ''))
  if (row === undefined || isGone === (row.column !== undefined)) {
    throw new Error(
      `changes 的「${text}」寫成 +表、-表[欄=值] 或 表[欄=值].欄，可能不會發生的後面加 ?`,
    )
  }
  return { kind: isGone ? 'delete' : 'change', row, mayStay }
}

// A column of the database as the contract names the field.
export const camel = (name: string): string =>
  name.replace(/_(\w)/g, (_, letter: string) => letter.toUpperCase())

type Link = {
  readonly table: string
  readonly name: string
  readonly parent: string | null
  readonly parentColumn: string | null
}
type Held = {
  readonly table: string
  readonly key: string
  readonly values: Readonly<Record<string, unknown>>
}

// The rows these belong to. An order whose lines change is a new version of it, and the example need
// not say so.
export const parentsOf = (
  links: readonly Link[],
  children: readonly Held[],
  rows: readonly Held[],
): ReadonlySet<string> =>
  new Set(
    children.flatMap((child) =>
      links
        .filter((link) => link.table === child.table && link.parentColumn !== null)
        .flatMap(({ name, parent, parentColumn }) =>
          rows.filter(
            (row) =>
              row.table === parent &&
              child.values[name] !== null &&
              row.values[parentColumn ?? ''] === child.values[name],
          ),
        )
        .map(({ key }) => key),
    ),
  )

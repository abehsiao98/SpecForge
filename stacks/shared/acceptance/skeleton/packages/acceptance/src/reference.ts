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

export type Change =
  | { readonly kind: 'add'; readonly table: string }
  | { readonly kind: 'delete' | 'change'; readonly row: Reference }

export const changeOf = (text: string): Change => {
  const added = /^\+(\w+)$/.exec(text)?.[1]
  if (added !== undefined) return { kind: 'add', table: added }
  const row = referenceOf(text.replace(/^-/, ''))
  if (row === undefined || text.startsWith('-') === (row.column !== undefined)) {
    throw new Error(`changes 的「${text}」寫成 +表、-表[欄=值] 或 表[欄=值].欄`)
  }
  return { kind: text.startsWith('-') ? 'delete' : 'change', row }
}

// What the user is told of a value that is not taken, when the contract's x-messages say nothing of it.
// A core that is not TypeScript has the same words of its own.

type Issue = {
  readonly code?: string | undefined
  readonly input?: unknown
  readonly origin?: unknown
  readonly minimum?: unknown
  readonly maximum?: unknown
  readonly inclusive?: unknown
}

const MISSING = '這個欄位必填。'
const INVALID = '格式或值不符合規定。'

const UNITS: Readonly<Record<string, string>> = { string: '個字', array: '項' }

export const refusalText = (issue: Issue): string => {
  const { code, input, origin, minimum, maximum, inclusive } = issue
  if (input === undefined) return MISSING
  const unit = UNITS[String(origin)]
  if (code === 'too_small') {
    if (unit === undefined)
      return `${inclusive === false ? '要大於' : '不能小於'} ${String(minimum)}。`
    return origin === 'string' && Number(minimum) <= 1
      ? MISSING
      : `至少要 ${String(minimum)} ${unit}。`
  }
  if (code === 'too_big') {
    if (unit === undefined)
      return `${inclusive === false ? '要小於' : '不能大於'} ${String(maximum)}。`
    return `最多 ${String(maximum)} ${unit}。`
  }
  return INVALID
}

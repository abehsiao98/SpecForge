import type { ProblemDetails } from '@{{PROJECT_NAME}}/contracts'

// Every way a call to the core can fail, told apart once: lib/api.ts turns each failure into an
// ApiError, so no page reads a status or an answer's body itself.
export type ProblemKind =
  | 'invalid'
  | 'signedOut'
  | 'forbidden'
  | 'notFound'
  | 'conflict'
  | 'tooMany'
  | 'refused'
  | 'failed'
  | 'unreachable'

export type Problem = {
  readonly kind: ProblemKind
  // What the user is told.
  readonly message: string
  // What to search the logs for. Without an answer there is none.
  readonly traceId?: string
  // The first message of each field, by its path in the body: lines[0].name.
  readonly fields: Readonly<Record<string, string>>
}

// The contract's types call what is thrown ProblemDetails, so what is read of those is there too.
export class ApiError extends Error {
  readonly problem: Problem
  readonly detail: string
  readonly traceId: string | undefined

  constructor(problem: Problem, cause: unknown) {
    super(problem.message, { cause })
    this.name = 'ApiError'
    this.problem = problem
    this.detail = problem.message
    this.traceId = problem.traceId
  }
}

const UNREACHABLE: Problem = {
  kind: 'unreachable',
  message: '連不上伺服器，請檢查網路後再試一次',
  fields: {},
}
const FAILED: Problem = { kind: 'failed', message: '出了一點問題，請稍後再試一次', fields: {} }

const KINDS: ReadonlyMap<number, ProblemKind> = new Map([
  [401, 'signedOut'],
  [403, 'forbidden'],
  [404, 'notFound'],
  [409, 'conflict'],
  [429, 'tooMany'],
])

// A proxy in between answers with a page of its own, which has none of these.
const isDetails = (body: unknown): body is ProblemDetails =>
  typeof body === 'object' && body !== null && 'detail' in body && 'traceId' in body

const answered = (status: number, body: unknown): Problem => {
  const kind = KINDS.get(status) ?? (status < 500 ? 'refused' : 'failed')
  if (!isDetails(body)) return { ...FAILED, kind }
  const fields = Object.entries(body.errors ?? {}).flatMap(([path, [first]]) =>
    first === undefined ? [] : [[path, first] as const],
  )
  return {
    kind: fields.length > 0 ? 'invalid' : kind,
    message: body.detail,
    traceId: body.traceId,
    fields: Object.fromEntries(fields),
  }
}

// What fetch throws when no answer came, or not all of it, or none in time.
const isUnanswered = (error: unknown): boolean =>
  error instanceof TypeError || (error instanceof Error && error.name === 'TimeoutError')

export const toApiError = (error: unknown, response: Response | undefined): unknown => {
  if (isUnanswered(error)) return new ApiError(UNREACHABLE, error)
  return response === undefined ? error : new ApiError(answered(response.status, error), error)
}

// Of anything that was thrown: what is not the core's answer is a mistake in this code.
export const problemOf = (error: unknown): Problem =>
  error instanceof ApiError ? error.problem : FAILED

// Trying again may help: the core or the way to it was down.
export const isPassing = (error: unknown): boolean =>
  error instanceof ApiError && ['failed', 'unreachable'].includes(error.problem.kind)
